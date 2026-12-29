pub mod error;
pub mod exams;
pub mod focus;
pub mod fsrs;
pub mod hlc;
pub mod models;
pub mod schema;
pub mod seed;
pub mod store;
pub mod sync;
pub mod tasks;
pub mod vault;

pub use error::{ForgeError, ForgeResult};
pub use fsrs::{schedule_review, FsrsScheduleResult, FsrsState, ReviewRating};
pub use store::ForgeStore;

#[cfg(test)]
mod tests {
    use chrono::Utc;

    use crate::fsrs::{schedule_review, FsrsState, ReviewRating};
    use crate::models::{
        CompleteFocusInput, QuickCardInput, ReviewCardInput, StartFocusInput, UpsertTaskInput,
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
                goal_minutes: 45,
            })
            .unwrap();

        let second_err = store.start_focus(StartFocusInput {
            workspace_id: boot.workspace.id.clone(),
            subject_id: subj.id.clone(),
            task_id: None,
            goal_minutes: 25,
        });
        assert!(second_err.is_err());

        let paused = store.pause_focus(&started.id).unwrap();
        assert_eq!(paused.status, "paused");
        let resumed = store.resume_focus(&started.id).unwrap();
        assert_eq!(resumed.status, "running");

        let done = store
            .complete_focus(CompleteFocusInput {
                session_id: started.id,
                understanding: 5,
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
    fn bidirectional_hlc_delta_sync_converges_across_two_devices() {
        let mac = ForgeStore::open_in_memory().unwrap();
        let ipad = ForgeStore::open_in_memory().unwrap();

        seed_demo_if_empty(&mac).unwrap();
        let initial_export = mac.export_changes("", 500).unwrap();
        let applied_on_ipad = ipad.apply_changes(&initial_export).unwrap();
        assert!(applied_on_ipad.applied > 10);

        // 两台设备在离线状态下分别写入独立变更：Mac 开启专注秒表，iPad 新增任务并复习卡片
        let mac_boot = mac.bootstrap().unwrap();
        let ipad_boot = ipad.bootstrap().unwrap();
        assert_eq!(mac_boot.workspace.id, ipad_boot.workspace.id);

        let mac_session = mac
            .start_focus(StartFocusInput {
                workspace_id: mac_boot.workspace.id.clone(),
                subject_id: mac_boot.subjects[0].id.clone(),
                task_id: None,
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

        // 双向增量同步并验证幂等重放
        let mac_delta = mac.export_changes(&initial_export.latest_hlc, 500).unwrap();
        let ipad_delta = ipad
            .export_changes(&initial_export.latest_hlc, 500)
            .unwrap();

        ipad.apply_changes(&mac_delta).unwrap();
        mac.apply_changes(&ipad_delta).unwrap();
        let idempotent = mac.apply_changes(&ipad_delta).unwrap();
        assert_eq!(idempotent.applied, 0);

        // 验证两台设备完全收敛：iPad 接力到 Mac 正在跑的秒表，Mac 收到 iPad 新建的任务和复习进度
        let ipad_after = ipad.bootstrap().unwrap();
        let mac_after = mac.bootstrap().unwrap();
        assert_eq!(
            ipad_after.active_focus.as_ref().map(|f| f.id.as_str()),
            Some(mac_session.id.as_str())
        );
        assert!(mac_after.tasks.iter().any(|t| t.id == ipad_task.id));
        let mac_card = mac_after.cards.iter().find(|c| c.id == card_id).unwrap();
        assert_eq!(mac_card.reps, 1);
    }
}
