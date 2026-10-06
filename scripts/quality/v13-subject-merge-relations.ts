import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../packages/db/src/index";
import { ApiError } from "../../apps/web/lib/api/responses";
import { createNote } from "../../apps/web/lib/study/notes-service";
import { listSubjectDuplicatePreviews } from "../../apps/web/lib/study/subject-duplicate-query-service";
import { mergeWorkspaceSubjects } from "../../apps/web/lib/study/subject-merge-service";
import { listRecentSubjectMergeOperations, undoWorkspaceSubjectMerge } from "../../apps/web/lib/study/subject-merge-undo-service";
import { assertCompleteGraphSubject, seedCompleteSubjectMergeGraph, seedSubjectMergePair, type CompleteSubjectMergeFixture } from "./v13-subject-merge-runtime-fixture";
import { queueTransactions } from "./v13-subject-merge-concurrency";

type Fixture = CompleteSubjectMergeFixture & { targetNode: string };
type Mutation = (f: Fixture) => Promise<unknown>;
const mutations: Array<[string, Mutation]> = [
  ["new_note_task", f => createLinkedNote(f)],
  ["new_completed_session_task", f => prisma.studySession.create({ data: {
    userId: f.actorId, workspaceId: f.workspaceId, subjectId: f.targetSubjectId, taskId: f.sourceIds.task,
    status: "COMPLETED", startedAt: new Date(), endedAt: new Date(),
  } })],
  ["task_primary_node", f => prisma.studyTask.update({ where: { id: f.sourceIds.task }, data: { syllabusNodeId: f.targetNode } })],
  ["session_primary_node", f => prisma.studySession.update({ where: { id: f.sourceIds.session }, data: { syllabusNodeId: f.targetNode } })],
  ["note_primary_node", f => prisma.note.update({ where: { id: f.sourceIds.note }, data: { syllabusNodeId: f.targetNode } })],
  ["mistake_primary_node", f => prisma.mistake.update({ where: { id: f.sourceIds.mistake }, data: { syllabusNodeId: f.targetNode } })],
  ["syllabus_parent", f => prisma.syllabusNode.update({ where: { id: f.sourceIds.syllabusNode }, data: { parentId: f.targetNode } })],
  ["task_related_node", f => prisma.studyTaskRelatedSyllabusNode.create({ data: { taskId: f.sourceIds.task, syllabusNodeId: f.targetNode } })],
  ["note_related_node", f => prisma.noteRelatedSyllabusNode.create({ data: { noteId: f.sourceIds.note, syllabusNodeId: f.targetNode } })],
  ["inbox_primary_node", f => prisma.planInboxItem.update({ where: { id: f.sourceIds.genericInbox }, data: { primaryNodeId: f.targetNode } })],
  ["inbox_related_node", f => prisma.planInboxItem.update({ where: { id: f.sourceIds.genericInbox }, data: { relatedNodeIds: [f.targetNode] } })],
  ["loss_node", f => prisma.simulationLossItem.create({ data: { simulationSubjectResultId: f.sourceIds.simulationResult, syllabusNodeId: f.targetNode, reason: "OTHER", lostScore: 1 } })],
  ["loss_mistake", async f => {
    const mistake = await prisma.mistake.create({ data: { ownerUserId: f.actorId, subjectId: f.targetSubjectId, title: "新错题", questionText: "fixture" } });
    return prisma.simulationLossItem.create({ data: { simulationSubjectResultId: f.sourceIds.simulationResult, mistakeId: mistake.id, reason: "OTHER", lostScore: 1 } });
  }],
  ...["task", "inbox"].map(kind => [`${kind}_milestone`, async (f: Fixture) => {
    const milestone = await createMilestone(f, f.targetSubjectId);
    return kind === "task"
      ? prisma.studyTask.update({ where: { id: f.sourceIds.task }, data: { planMilestoneId: milestone.id } })
      : prisma.planInboxItem.update({ where: { id: f.sourceIds.genericInbox }, data: { planMilestoneId: milestone.id } });
  }] as [string, Mutation]),
  ...([['noteId', 'note'], ['mistakeId', 'mistake'], ['studyResourceId', 'resource'], ['syllabusNodeId', 'syllabusNode']] as const).map(([key, id]) => [`review_${id}`, async (f: Fixture) => {
    const targetType = { note: "NOTE", mistake: "MISTAKE", resource: "STUDY_RESOURCE", syllabusNode: "SYLLABUS_NODE" }[id];
    const schedule = await prisma.reviewSchedule.create({ data: { ownerUserId: f.actorId, workspaceId: f.workspaceId,
      targetType, dueDate: new Date(), [key]: f.sourceIds[id] } });
    const task = await targetTask(f);
    return prisma.studyTask.update({ where: { id: task.id }, data: { reviewScheduleId: schedule.id } });
  }] as [string, Mutation]),
  ...(["note", "mistake"] as const).map(kind => [`evidence_${kind}`, async (f: Fixture) => {
    const item = kind === "note"
      ? await prisma.note.create({ data: { ownerUserId: f.actorId, subjectId: f.targetSubjectId, title: "新证据", content: "fixture" } })
      : await prisma.mistake.create({ data: { ownerUserId: f.actorId, subjectId: f.targetSubjectId, title: "新证据", questionText: "fixture" } });
    return prisma.auditEvent.create({ data: { actorId: f.actorId, entityType: "StudySession", entityId: f.sourceIds.session,
      action: "STUDY_SESSION_EVIDENCE_LINKED", metadata: { evidenceType: kind, evidenceId: item.id, label: "fixture" } } });
  }] as [string, Mutation]),
  ...(["note", "mistake"] as const).map(kind => [`archived_evidence_${kind}`, async (f: Fixture) => {
    const item = kind === "note"
      ? await prisma.note.create({ data: { ownerUserId: f.actorId, subjectId: f.targetSubjectId, title: "可恢复卡片", content: "fixture", archivedAt: new Date() } })
      : await prisma.mistake.create({ data: { ownerUserId: f.actorId, subjectId: f.targetSubjectId, title: "可恢复错题", questionText: "fixture", archivedAt: new Date() } });
    return prisma.auditEvent.create({ data: { actorId: f.actorId, entityType: "StudySession", entityId: f.sourceIds.session,
      action: "STUDY_SESSION_EVIDENCE_LINKED", metadata: { evidenceType: kind, evidenceId: item.id, label: "fixture" } } });
  }] as [string, Mutation]),
];

export const subjectMergeRelationChecks: Array<[string, () => Promise<void>]> = [
  ...mutations.map(([name, mutate]) => [`undo_relation_${name}`, async () => { const f = await mergedFixture(); await mutate(f); await assertBlocked(f); }] as [string, () => Promise<void>]),
  ["undo_related_only_knowledge", verifyRelatedOnlyKnowledge],
  ["undo_keeps_other_knowledge_subject", verifyRemainingKnowledgeSubject],
  ["undo_allows_unrelated_edits_and_weak_links", verifyAllowedChanges],
  ["undo_rejects_cross_source_relation", verifyCrossSourceRelation],
  ["note_before_undo", () => verifyNoteRace(true)],
  ["undo_before_note", () => verifyNoteRace(false)],
];

async function verifyCrossSourceRelation() {
  const f = await seedCompleteSubjectMergeGraph(await seedSubjectMergePair("multi-source"));
  const third = await prisma.subject.create({ data: { workspaceId: f.workspaceId, stableKey: randomUUID(), name: "数学 ", color: "#64748b" } });
  const task = await prisma.studyTask.create({ data: { ownerUserId: f.actorId, subjectId: third.id,
    title: "第二来源任务", type: "study", plannedDate: new Date(), estimatedMinutes: 5 } });
  await merge(f);
  await prisma.note.update({ where: { id: f.sourceIds.note }, data: { taskId: task.id } });
  await assertBlocked(f);
  assert.equal((await prisma.studyTask.findUniqueOrThrow({ where: { id: task.id } })).subjectId, f.targetSubjectId);
}

async function mergedFixture(): Promise<Fixture> {
  const f = await seedCompleteSubjectMergeGraph(await seedSubjectMergePair("relations"));
  const targetNode = await prisma.syllabusNode.create({ data: { subjectId: f.targetSubjectId, title: "目标节点", kind: "TOPIC" } });
  await merge(f);
  return { ...f, targetNode: targetNode.id };
}

async function merge(f: CompleteSubjectMergeFixture) {
  const preview = (await listSubjectDuplicatePreviews(f.actorId, f.workspaceId))[0];
  assert.equal(preview.recommendedTargetId, f.targetSubjectId);
  return mergeWorkspaceSubjects(f.actorId, { workspaceId: f.workspaceId, targetSubjectId: f.targetSubjectId,
    sourceSubjectIds: preview.subjects.filter(s => s.subject.id !== f.targetSubjectId).map(s => s.subject.id), snapshotHash: preview.snapshotHash,
    expectedWorkspaceRevision: preview.workspaceRevision, idempotencyKey: randomUUID(), confirm: true });
}

async function undoInput(f: CompleteSubjectMergeFixture) {
  const operation = (await listRecentSubjectMergeOperations(f.actorId, f.workspaceId))[0];
  return { workspaceId: f.workspaceId, operationId: operation.id, expectedWorkspaceRevision: operation.workspaceRevision,
    undoSnapshotHash: operation.undoSnapshotHash, idempotencyKey: randomUUID(), confirm: true as const };
}

async function assertBlocked(f: CompleteSubjectMergeFixture) {
  const operation = (await listRecentSubjectMergeOperations(f.actorId, f.workspaceId))[0];
  assert.equal(operation.status, "BLOCKED");
  assert.ok(operation.blockingFields.length > 0);
  const input = await undoInput(f);
  await assert.rejects(undoWorkspaceSubjectMerge(f.actorId, input), e => e instanceof ApiError && e.code === "SUBJECT_MERGE_UNDO_SCOPE_CHANGED");
  assert.equal((await prisma.examWorkspace.findUniqueOrThrow({ where: { id: f.workspaceId } })).revision, input.expectedWorkspaceRevision);
  assert.equal(await prisma.auditEvent.count({ where: { actorId: f.actorId, action: "SUBJECT_MERGE_UNDONE" } }), 0);
  await assertCompleteGraphSubject(f, f.targetSubjectId, false);
}

function targetTask(f: CompleteSubjectMergeFixture) {
  return prisma.studyTask.findFirstOrThrow({ where: { subjectId: f.targetSubjectId, id: { not: f.sourceIds.task } } });
}

function createLinkedNote(f: CompleteSubjectMergeFixture) {
  return createNote({ idempotencyKey: randomUUID(), subjectId: f.targetSubjectId, taskId: f.sourceIds.task,
    title: "合并后新笔记", content: "真实业务服务创建，不能由撤销拆散科目关联。" }, f.actorId);
}

async function verifyRelatedOnlyKnowledge() {
  const f = await seedCompleteSubjectMergeGraph(await seedSubjectMergePair("related-only"));
  const third = await prisma.subject.create({ data: { workspaceId: f.workspaceId, stableKey: randomUUID(), name: "第三科目", color: "#64748b" } });
  const point = await prisma.knowledgePoint.create({ data: { userId: f.actorId, workspaceId: f.workspaceId, stableKey: randomUUID(), title: "仅关联科目匹配", primarySubjectId: third.id } });
  await prisma.knowledgePointSubject.create({ data: { knowledgePointId: point.id, subjectId: f.sourceSubjectId, role: "RELATED" } });
  await merge(f);
  const task = await targetTask(f);
  await prisma.studyTaskKnowledgePoint.create({ data: { taskId: task.id, knowledgePointId: point.id } });
  await assertBlocked(f);
}

async function verifyRemainingKnowledgeSubject() {
  const f = await mergedFixture();
  const task = await targetTask(f);
  await prisma.knowledgePointSubject.create({ data: { knowledgePointId: f.sourceIds.primaryKnowledgePoint, subjectId: f.targetSubjectId, role: "RELATED" } });
  await prisma.studyTaskKnowledgePoint.create({ data: { taskId: task.id, knowledgePointId: f.sourceIds.primaryKnowledgePoint } });
  await undoWorkspaceSubjectMerge(f.actorId, await undoInput(f));
  assert.equal(await prisma.knowledgePointSubject.count({ where: { knowledgePointId: f.sourceIds.primaryKnowledgePoint, subjectId: f.targetSubjectId } }), 1);
}

async function verifyAllowedChanges() {
  const f = await mergedFixture();
  const milestone = await createMilestone(f, null);
  await prisma.studyTask.update({ where: { id: f.sourceIds.task }, data: { title: "保留新标题", planMilestoneId: milestone.id } });
  const note = await prisma.note.create({ data: { ownerUserId: f.actorId, subjectId: f.targetSubjectId, title: "无关目标笔记", content: "保留" } });
  await prisma.studyResourceNoteLink.create({ data: { resourceId: f.sourceIds.resource, noteId: note.id } });
  await undoWorkspaceSubjectMerge(f.actorId, await undoInput(f));
  assert.equal((await prisma.studyTask.findUniqueOrThrow({ where: { id: f.sourceIds.task } })).title, "保留新标题");
  assert.equal((await prisma.note.findUniqueOrThrow({ where: { id: note.id } })).subjectId, f.targetSubjectId);
  assert.equal(await prisma.studyResourceNoteLink.count({ where: { resourceId: f.sourceIds.resource, noteId: note.id } }), 1);
}

async function createMilestone(f: CompleteSubjectMergeFixture, subjectId: string | null) {
  const original = await prisma.planMilestone.findUniqueOrThrow({ where: { id: f.sourceIds.milestone } });
  return prisma.planMilestone.create({ data: { ownerUserId: f.actorId, workspaceId: f.workspaceId,
    stagePlanId: original.stagePlanId, stableKey: randomUUID(), subjectId, title: "新里程碑" } });
}

async function verifyNoteRace(noteFirst: boolean) {
  const f = await mergedFixture();
  const input = await undoInput(f);
  const note = () => createLinkedNote(f);
  const undo = () => undoWorkspaceSubjectMerge(f.actorId, input);
  const [first, second] = await queueTransactions(f, noteFirst ? note : undo, noteFirst ? undo : note);
  assert.equal(first.status, "fulfilled");
  assert.equal(second.status, "rejected");
  if (second.status === "rejected") assert.ok(["SUBJECT_MERGE_UNDO_RETRY_REQUIRED", "SUBJECT_MERGE_UNDO_SCOPE_CHANGED", "TASK_SUBJECT_MISMATCH"].includes(second.reason?.message));
  const tasks = await prisma.note.findMany({ where: { ownerUserId: f.actorId, taskId: f.sourceIds.task }, include: { task: true } });
  assert.ok(tasks.every(row => row.subjectId === row.task?.subjectId));
}
