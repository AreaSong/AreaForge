pub mod analytics;
pub mod cockpit_ext;
pub mod cockpit_merge;
pub mod error;
pub mod focus;
pub mod fsrs;
pub mod hlc;
pub mod knowledge_ext;
pub mod models;
pub mod models_cockpit;
pub mod models_inputs;
pub mod roadmap;
pub mod schema;
pub mod seed;
pub mod seed_cockpit;
pub mod store;
pub mod sync;
pub mod tasks;
pub mod tasks_ext;
pub mod testing;
pub mod tree_import;
pub mod vault;

pub use error::{ForgeError, ForgeResult};
pub use fsrs::{schedule_review, FsrsScheduleResult, FsrsState, ReviewRating};
pub use store::ForgeStore;

#[cfg(test)]
mod tests {
    use chrono::Utc;

    use crate::fsrs::{schedule_review, FsrsState, ReviewRating};
    use crate::models::{
        CompleteFocusInput, ImportTreeInput, PracticeMistakeInput, QuickCardInput,
        ResolveDraftInput, ReviewCardInput, StartFocusInput, SubmitRetestInput, UpsertTaskInput,
    };
    use crate::seed::seed_demo_if_empty;
    use crate::ForgeStore;

    #[test]
    fn fsrs_intervals_increase_monotonically_with_rating() {
        let now = Utc::now();
        let initial = FsrsState {
            stability: 0.0,
            difficulty: 5.0,
            reps: 0,
            lapses: 0,
        };
        let r_again = schedule_review(initial, ReviewRating::Again, now);
        let r_hard = schedule_review(initial, ReviewRating::Hard, now);
        let r_good = schedule_review(initial, ReviewRating::Good, now);
        let r_easy = schedule_review(initial, ReviewRating::Easy, now);

        assert!(r_again.interval_days < r_hard.interval_days);
        assert!(r_hard.interval_days < r_good.interval_days);
        assert!(r_good.interval_days < r_easy.interval_days);

        let second_good = schedule_review(r_good.state, ReviewRating::Good, now);
        assert!(second_good.interval_days > r_good.interval_days);
        assert_eq!(second_good.state.reps, 2);
    }

    #[test]
    fn focus_enforces_single_active_and_creates_quick_card_on_closeout() {
        let store = ForgeStore::open_in_memory().unwrap();
        seed_demo_if_empty(&store).unwrap();
        let boot = store.bootstrap().unwrap();
        let subj = &boot.subjects[0];

        let started = store
            .start_focus(StartFocusInput {
                workspace_id: boot.workspace.id.clone(),
                subject_id: subj.id.clone(),
                task_id: boot.tasks.first().map(|t| t.id.clone()),
                mode: Some("spec45".into()),
                goal_minutes: 45,
            })
            .unwrap();

        assert!(store
            .start_focus(StartFocusInput {
                workspace_id: boot.workspace.id.clone(),
                subject_id: subj.id.clone(),
                task_id: None,
                mode: Some("pomo25".into()),
                goal_minutes: 25,
            })
            .is_err());

        assert_eq!(store.pause_focus(&started.id).unwrap().status, "paused");
        assert_eq!(store.resume_focus(&started.id).unwrap().status, "running");

        let done = store
            .complete_focus(CompleteFocusInput {
                session_id: started.id,
                understanding: 5,
                effective_minutes: Some(40),
                summary: Some("彻底掌握条件极值".into()),
                mark_task_done: Some(true),
                quick_card: Some(QuickCardInput {
                    kind: "mistake".into(),
                    front: "拉格朗日乘数法需要检查边界点吗？".into(),
                    back: "必须单独检查闭区域边界与不可导点。".into(),
                    syllabus_node_id: None,
                }),
            })
            .unwrap();
        assert_eq!(done.status, "completed");

        let after = store.bootstrap().unwrap();
        assert!(after.active_focus.is_none());
        assert_eq!(after.cards.len(), boot.cards.len() + 1);
    }

    #[test]
    fn cockpit_mistake_practice_does_not_pollute_fsrs_and_retest_drafts_work() {
        let store = ForgeStore::open_in_memory().unwrap();
        seed_demo_if_empty(&store).unwrap();
        let boot = store.bootstrap().unwrap();

        // 错题专项练习绝不篡改 FSRS due_at 排期
        let mistake = boot.cards.iter().find(|c| c.kind == "mistake").unwrap();
        let original_due = mistake.due_at.clone();
        let practiced = store
            .record_mistake_practice(PracticeMistakeInput {
                card_id: mistake.id.clone(),
                passed: true,
            })
            .unwrap();
        assert_eq!(practiced.due_at, original_due);
        assert_eq!(practiced.practice_count, 1);
        assert_eq!(practiced.last_practice_passed, Some(true));

        // 专项复测提交自动更新关联考点与考纲掌握度
        let retest = boot.retests.first().unwrap();
        let done_retest = store
            .submit_retest(SubmitRetestInput {
                retest_id: retest.id.clone(),
                status: "passed".into(),
                score: 92,
                reflection: Some("边界判定完整讲清".into()),
                create_remedy_draft: Some(false),
            })
            .unwrap();
        assert_eq!(done_retest.status, "passed");

        // 确认中心草稿确认后自动转入正式任务
        let before_tasks = boot.tasks.len();
        let draft = boot.plan_drafts.first().unwrap();
        let resolved = store
            .resolve_plan_draft(ResolveDraftInput {
                draft_id: draft.id.clone(),
                action: "confirm".into(),
                target_date: None,
            })
            .unwrap();
        assert_eq!(resolved.status, "confirmed");

        // 学习树 Markdown 批量导入
        let imported = store
            .import_learning_tree(ImportTreeInput {
                subject_id: boot.subjects[0].id.clone(),
                markdown_outline: "- 第六章 微分方程\n  - 6.1 可分离变量\n  - 6.2 齐次方程".into(),
            })
            .unwrap();
        assert_eq!(imported.len(), 3);
        assert_eq!(
            imported[1].parent_id.as_deref(),
            Some(imported[0].id.as_str())
        );

        let after = store.bootstrap().unwrap();
        assert_eq!(after.tasks.len(), before_tasks + 1);
        let updated_pt = after
            .knowledge_points
            .iter()
            .find(|p| p.id == "pt-hessian")
            .unwrap();
        assert_eq!(updated_pt.status, "mastered");
        assert_eq!(updated_pt.mastery_score, 92);
    }

    #[test]
    fn bidirectional_hlc_delta_sync_converges_across_two_devices() {
        let mac = ForgeStore::open_in_memory().unwrap();
        let ipad = ForgeStore::open_in_memory().unwrap();

        seed_demo_if_empty(&mac).unwrap();
        let initial_export = mac.export_changes("", 500).unwrap();
        let applied_on_ipad = ipad.apply_changes(&initial_export).unwrap();
        assert!(applied_on_ipad.applied > 20);

        let mac_boot = mac.bootstrap().unwrap();
        let ipad_boot = ipad.bootstrap().unwrap();
        assert_eq!(mac_boot.workspace.id, ipad_boot.workspace.id);
        assert_eq!(mac_boot.stages.len(), ipad_boot.stages.len());
        assert_eq!(mac_boot.motivations.len(), ipad_boot.motivations.len());

        let mac_session = mac
            .start_focus(StartFocusInput {
                workspace_id: mac_boot.workspace.id.clone(),
                subject_id: mac_boot.subjects[0].id.clone(),
                task_id: None,
                mode: Some("flow".into()),
                goal_minutes: 50,
            })
            .unwrap();

        let ipad_task = ipad
            .upsert_task(UpsertTaskInput {
                id: None,
                workspace_id: ipad_boot.workspace.id.clone(),
                subject_id: ipad_boot.subjects[1].id.clone(),
                syllabus_node_id: None,
                title: "iPad 离线新增：精读 408 计网 TCP 拥塞控制".into(),
                planned_date: None,
                priority: Some(3),
                estimated_minutes: Some(40),
            })
            .unwrap();

        let card_id = ipad_boot.cards[0].id.clone();
        ipad.submit_card_review(ReviewCardInput {
            card_id: card_id.clone(),
            rating: ReviewRating::Good,
            duration_ms: Some(4200),
        })
        .unwrap();

        let mac_delta = mac.export_changes(&initial_export.latest_hlc, 500).unwrap();
        let ipad_delta = ipad
            .export_changes(&initial_export.latest_hlc, 500)
            .unwrap();
        ipad.apply_changes(&mac_delta).unwrap();
        mac.apply_changes(&ipad_delta).unwrap();
        assert_eq!(mac.apply_changes(&ipad_delta).unwrap().applied, 0);

        let ipad_after = ipad.bootstrap().unwrap();
        let mac_after = mac.bootstrap().unwrap();
        assert_eq!(
            ipad_after.active_focus.as_ref().map(|f| f.id.as_str()),
            Some(mac_session.id.as_str())
        );
        assert!(mac_after.tasks.iter().any(|t| t.id == ipad_task.id));
        assert_eq!(
            mac_after
                .cards
                .iter()
                .find(|c| c.id == card_id)
                .unwrap()
                .reps,
            1
        );
    }
}
