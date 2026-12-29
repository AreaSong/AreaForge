use forge_core::models::{
    CommitTreeImportInput, DebtReorderInput, DeferTaskInput, ImportTreeInput, MergeSubjectsInput,
    ResolveDraftInput, RestoreArchivedInput, RestoreCardSnapshotInput, ReviewCardInput,
    RollbackTreeBatchInput, SaveTaskMetaInput, UpsertCardInput, UpsertPlanDraftInput,
    UpsertSubjectInput, UpsertTaskInput, UpsertWorkspaceInput,
};
use forge_core::seed::seed_demo_if_empty;
use forge_core::{ForgeStore, ReviewRating};

#[test]
fn multi_workspace_switch_and_subject_merge_undo_keep_unique_hlcs() {
    let store = ForgeStore::open_in_memory().unwrap();
    seed_demo_if_empty(&store).unwrap();
    let boot = store.bootstrap().unwrap();
    let ws2 = store
        .upsert_workspace(UpsertWorkspaceInput {
            id: None,
            name: "CPA 冲刺空间".into(),
            target_exam_date: Some("2027-08-20".into()),
            daily_goal_minutes: 180,
        })
        .unwrap();
    store.switch_workspace(&ws2.id).unwrap();
    assert_eq!(store.bootstrap().unwrap().workspace.id, ws2.id);
    assert_eq!(store.bootstrap().unwrap().workspaces.len(), 2);

    store.switch_workspace(&boot.workspace.id).unwrap();
    let dup = store
        .upsert_subject(UpsertSubjectInput {
            id: None,
            workspace_id: boot.workspace.id.clone(),
            name: "数学一(重复)".into(),
            color: "#2dd4bf".into(),
            group_name: None,
            weekly_budget_minutes: Some(180),
            target_weight: 20,
            sort_order: None,
        })
        .unwrap();
    let syl = store
        .upsert_syllabus_node(forge_core::models::UpsertSyllabusInput {
            id: None,
            subject_id: dup.id.clone(),
            parent_id: None,
            title: "合并迁移考纲章节".into(),
            status: Some("learning".into()),
            importance: 4,
            mastery_score: 50,
        })
        .unwrap();
    store
        .upsert_task(UpsertTaskInput {
            id: None,
            workspace_id: boot.workspace.id.clone(),
            subject_id: dup.id.clone(),
            syllabus_node_id: Some(syl.id.clone()),
            title: "合并迁移测试任务".into(),
            planned_date: None,
            priority: Some(2),
            estimated_minutes: Some(30),
        })
        .unwrap();
    let target_id = boot.subjects[0].id.clone();
    let merged = store
        .merge_subjects(MergeSubjectsInput {
            workspace_id: boot.workspace.id.clone(),
            source_subject_id: dup.id.clone(),
            target_subject_id: target_id.clone(),
        })
        .unwrap();
    assert!(merged.moved_count >= 2);
    let mid = store.bootstrap().unwrap();
    assert!(mid.can_undo_subject_merge);
    assert!(mid
        .syllabus_nodes
        .iter()
        .any(|n| n.id == syl.id && n.subject_id == target_id));

    let undone = store.undo_subject_merge().unwrap();
    assert!(!undone.can_undo);
    let after = store.bootstrap().unwrap();
    assert!(after.subjects.iter().any(|s| s.id == dup.id));
    assert!(after
        .syllabus_nodes
        .iter()
        .any(|n| n.id == syl.id && n.subject_id == dup.id));
    assert!(after
        .tasks
        .iter()
        .any(|t| t.title == "合并迁移测试任务" && t.subject_id == dup.id));
}

#[test]
fn tree_import_diff_preview_commit_rollback_and_export() {
    let store = ForgeStore::open_in_memory().unwrap();
    seed_demo_if_empty(&store).unwrap();
    let boot = store.bootstrap().unwrap();
    let subj_id = boot.subjects[0].id.clone();
    let md = "- 第九章 级数专题\n  - 9.1 正项级数判别法\n  - 9.2 幂级数收敛域";

    let preview1 = store
        .preview_learning_tree(ImportTreeInput {
            subject_id: subj_id.clone(),
            markdown_outline: md.into(),
        })
        .unwrap();
    assert_eq!(preview1.create_count, 3);
    assert_eq!(preview1.skip_count, 0);

    let batch = store
        .commit_learning_tree(CommitTreeImportInput {
            workspace_id: boot.workspace.id.clone(),
            subject_id: subj_id.clone(),
            label: Some("级数导入测试".into()),
            markdown_outline: md.into(),
        })
        .unwrap();
    assert_eq!(batch.created_ids.len(), 3);

    let preview2 = store
        .preview_learning_tree(ImportTreeInput {
            subject_id: subj_id.clone(),
            markdown_outline: md.into(),
        })
        .unwrap();
    assert_eq!(preview2.create_count, 0);
    assert_eq!(preview2.skip_count, 3);

    // 子节点位于新建父节点下时，即使顶层存在同名节点，也不应误判为 skip_existing
    let preview_child_same_name = store
        .preview_learning_tree(ImportTreeInput {
            subject_id: subj_id.clone(),
            markdown_outline: "- 全新第十章\n  - 第九章 级数专题".into(),
        })
        .unwrap();
    assert_eq!(preview_child_same_name.create_count, 2);
    assert_eq!(preview_child_same_name.skip_count, 0);

    let exported = store
        .export_learning_tree(&boot.workspace.id, Some(&subj_id))
        .unwrap();
    assert!(exported.markdown.contains("第九章 级数专题"));

    let rolled = store
        .rollback_learning_tree_batch(RollbackTreeBatchInput {
            workspace_id: boot.workspace.id.clone(),
            batch_id: batch.id,
        })
        .unwrap();
    assert_eq!(rolled, 3);
}

#[test]
fn task_cycle_detection_debt_reorder_card_undo_and_archive_restore() {
    let store = ForgeStore::open_in_memory().unwrap();
    seed_demo_if_empty(&store).unwrap();
    let boot = store.bootstrap().unwrap();
    let ws_id = boot.workspace.id.clone();
    let subj_id = boot.subjects[0].id.clone();

    let t1 = store
        .upsert_task(UpsertTaskInput {
            id: None,
            workspace_id: ws_id.clone(),
            subject_id: subj_id.clone(),
            syllabus_node_id: None,
            title: "前置任务 A".into(),
            planned_date: Some("2025-01-01".into()),
            priority: Some(3),
            estimated_minutes: Some(45),
        })
        .unwrap();
    let t2 = store
        .upsert_task(UpsertTaskInput {
            id: None,
            workspace_id: ws_id.clone(),
            subject_id: subj_id.clone(),
            syllabus_node_id: None,
            title: "后置任务 B".into(),
            planned_date: Some("2025-01-02".into()),
            priority: Some(2),
            estimated_minutes: Some(45),
        })
        .unwrap();
    store
        .save_task_meta(SaveTaskMetaInput {
            workspace_id: ws_id.clone(),
            task_id: t2.id.clone(),
            prerequisite_ids: vec![t1.id.clone()],
            note: "先做 A".into(),
        })
        .unwrap();
    assert!(store
        .save_task_meta(SaveTaskMetaInput {
            workspace_id: ws_id.clone(),
            task_id: t1.id.clone(),
            prerequisite_ids: vec![t2.id.clone()],
            note: "循环应被拒绝".into(),
        })
        .is_err());

    let preview = store
        .reorder_overdue_tasks(DebtReorderInput {
            workspace_id: ws_id.clone(),
            spread_days: 3,
            dry_run: true,
        })
        .unwrap();
    assert!(!preview.is_empty());
    let committed = store
        .reorder_overdue_tasks(DebtReorderInput {
            workspace_id: ws_id.clone(),
            spread_days: 3,
            dry_run: false,
        })
        .unwrap();
    assert!(committed
        .iter()
        .all(|t| t.planned_date.as_str() >= "2026-01-01"));

    store
        .defer_or_drop_task(DeferTaskInput {
            workspace_id: ws_id.clone(),
            task_id: t1.id.clone(),
            action: "drop".into(),
            target_date: None,
            reason: Some("已合并".into()),
        })
        .unwrap();
    let archived = store.list_archived_items(&ws_id).unwrap();
    assert!(archived.tasks.iter().any(|t| t.id == t1.id));
    store
        .restore_archived_item(RestoreArchivedInput {
            table: "tasks".into(),
            entity_id: t1.id.clone(),
        })
        .unwrap();
    assert!(store
        .bootstrap()
        .unwrap()
        .tasks
        .iter()
        .any(|t| t.id == t1.id));

    // Card rating undo + suspended excluded from due queue
    let card = &boot.cards[0];
    let snap = RestoreCardSnapshotInput {
        card_id: card.id.clone(),
        stability: card.stability,
        difficulty: card.difficulty,
        reps: card.reps,
        lapses: card.lapses,
        due_at: card.due_at.clone(),
        mastery_state: card.mastery_state.clone(),
    };
    store
        .submit_card_review(ReviewCardInput {
            card_id: card.id.clone(),
            rating: ReviewRating::Good,
            duration_ms: Some(1500),
        })
        .unwrap();
    assert!(!store.list_card_reviews(&card.id).unwrap().is_empty());
    let restored = store.restore_card_snapshot(snap).unwrap();
    assert_eq!(restored.reps, card.reps);

    store
        .upsert_card(UpsertCardInput {
            id: Some(card.id.clone()),
            workspace_id: ws_id.clone(),
            subject_id: card.subject_id.clone(),
            syllabus_node_id: card.syllabus_node_id.clone(),
            kind: card.kind.clone(),
            front: card.front.clone(),
            back: card.back.clone(),
            error_tag: card.error_tag.clone(),
            mastery_state: Some("suspended".into()),
            attachments: None,
        })
        .unwrap();
    assert!(!store.bootstrap().unwrap().due_card_ids.contains(&card.id));

    let diag = store.get_system_diagnostics(&ws_id).unwrap();
    assert!(!diag.tables.is_empty());
    assert!(diag.oplog_count > 0);

    // 确认中心已忽略草稿支持重新放回待确认 (reopen)
    let draft = store
        .upsert_plan_draft(UpsertPlanDraftInput {
            id: None,
            workspace_id: ws_id,
            source: Some("manual".into()),
            category: Some("task".into()),
            subject_id: Some(subj_id),
            syllabus_node_id: None,
            title: "测试忽略后重新打开".into(),
            rationale: None,
            suggested_date: None,
            estimated_minutes: Some(30),
        })
        .unwrap();
    let dismissed = store
        .resolve_plan_draft(ResolveDraftInput {
            draft_id: draft.id.clone(),
            action: "dismiss".into(),
            target_date: None,
        })
        .unwrap();
    assert_eq!(dismissed.status, "dismissed");
    let reopened = store
        .resolve_plan_draft(ResolveDraftInput {
            draft_id: draft.id,
            action: "reopen".into(),
            target_date: None,
        })
        .unwrap();
    assert_eq!(reopened.status, "pending");
}
