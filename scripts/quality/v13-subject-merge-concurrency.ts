import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { prisma } from "../../packages/db/src/index";
import { ApiError } from "../../apps/web/lib/api/responses";
import { lockActorWorkspaceScope, workspaceLockNamespace } from "../../apps/web/lib/study/exam-workspace-service";
import { listSubjectDuplicatePreviews } from "../../apps/web/lib/study/subject-duplicate-query-service";
import { mergeWorkspaceSubjects } from "../../apps/web/lib/study/subject-merge-service";
import { listRecentSubjectMergeOperations, undoWorkspaceSubjectMerge } from "../../apps/web/lib/study/subject-merge-undo-service";
import { createStudyTask } from "../../apps/web/lib/study/task-command-service";
import { startStudySession } from "../../apps/web/lib/study/session-lifecycle-service";
import { listStagePlans } from "../../apps/web/lib/study/stage-service";
import { addTargetReferenceWeight, seedSubjectMergePair, type SubjectMergePair } from "./v13-subject-merge-runtime-fixture";

type Check = readonly [string, () => Promise<void>];
export const subjectMergeConcurrencyChecks: Check[] = [
  ...[false, true].flatMap((members): Check[] => [
    [`${members ? "member" : "personal"}_task_before_merge`, () => verifyTaskRace(members, true)],
    [`${members ? "member" : "personal"}_merge_before_task`, () => verifyTaskRace(members, false)],
  ]),
  ["session_before_merge", () => verifySessionRace(true)],
  ["merge_before_session", () => verifySessionRace(false)],
  ["session_before_undo", () => verifyUndoSessionRace(true)],
  ["undo_before_session", () => verifyUndoSessionRace(false)],
  ["same_key_concurrent_merge", () => verifyDoubleMerge(true)],
  ["different_key_concurrent_merge", () => verifyDoubleMerge(false)],
  ["current_stage_outside_history_limit", verifyStageHistory],
];

async function verifyTaskRace(members: boolean, writerFirst: boolean) {
  const pair = await seedSubjectMergePair("task-race");
  await addTargetReferenceWeight(pair, 3);
  const memberId = members ? await addMember(pair) : pair.actorId;
  await withMemberMode(members, async () => {
    const input = await mergeCommand(pair);
    const writer = () => createTask(pair, memberId);
    const merge = () => mergeWorkspaceSubjects(pair.actorId, input);
    const [first, second] = await queueTransactions(pair, writerFirst ? writer : merge, writerFirst ? merge : writer, members);
    assert.equal(first.status, "fulfilled");
    assertConflict(second, writerFirst ? ["SUBJECT_MERGE_RETRY_REQUIRED", "SUBJECT_MERGE_SNAPSHOT_CONFLICT"] : ["SUBJECT_ARCHIVED"]);
    assert.equal(await danglingTasks(pair), 0);
    if (writerFirst) {
      const merged = await mergeWorkspaceSubjects(pair.actorId, await mergeCommand(pair));
      const moved = await prisma.studyTask.findMany({ where: { ownerUserId: memberId, title: "并发新引用" } });
      assert.equal(moved.length, 1);
      assert.equal(moved[0].subjectId, pair.targetSubjectId);
      assert.equal(merged.migratedReferenceCounts.studyTasks, 1);
      await undoWorkspaceSubjectMerge(pair.actorId, await undoCommand(pair));
      assert.equal((await prisma.studyTask.findUniqueOrThrow({ where: { id: moved[0].id } })).subjectId, pair.sourceSubjectId);
    }
  });
}

async function verifySessionRace(sessionFirst: boolean) {
  const pair = await seedSubjectMergePair("session-race");
  await addTargetReferenceWeight(pair, 3);
  const input = await mergeCommand(pair);
  const start = () => startStudySession({ idempotencyKey: randomUUID(), subjectId: pair.sourceSubjectId }, pair.actorId);
  const merge = () => mergeWorkspaceSubjects(pair.actorId, input);
  const [first, second] = await queueTransactions(pair, sessionFirst ? start : merge, sessionFirst ? merge : start);
  assert.equal(first.status, "fulfilled");
  assertConflict(second, sessionFirst ? ["SUBJECT_MERGE_RETRY_REQUIRED", "SUBJECT_MERGE_SNAPSHOT_CONFLICT"] : ["SUBJECT_ARCHIVED"]);
  if (sessionFirst) {
    const fresh = await mergeCommand(pair);
    await assert.rejects(() => mergeWorkspaceSubjects(pair.actorId, fresh), hasCode("ACTIVE_SESSION_BLOCKS_SUBJECT_MERGE"));
  }
  assert.equal(await prisma.studySession.count({ where: { workspaceId: pair.workspaceId, subject: { archivedAt: { not: null } } } }), 0);
}

async function verifyUndoSessionRace(sessionFirst: boolean) {
  const pair = await seedSubjectMergePair("undo-race");
  await addTargetReferenceWeight(pair, 3);
  const task = await createTask(pair, pair.actorId);
  await mergeWorkspaceSubjects(pair.actorId, await mergeCommand(pair));
  const input = await undoCommand(pair);
  const start = () => startStudySession({ idempotencyKey: randomUUID(), taskId: task.id }, pair.actorId);
  const undo = () => undoWorkspaceSubjectMerge(pair.actorId, input);
  const results = await queueTransactions(pair, sessionFirst ? start : undo, sessionFirst ? undo : start);
  assert.equal(results[0].status, "fulfilled");
  if (sessionFirst) assertConflict(results[1], ["SUBJECT_MERGE_UNDO_RETRY_REQUIRED"]);
  else assert.equal(results[1].status, "fulfilled");
  const stored = await prisma.studyTask.findUniqueOrThrow({ where: { id: task.id } });
  const session = await prisma.studySession.findFirstOrThrow({ where: { taskId: task.id } });
  assert.equal(session.subjectId, stored.subjectId);
  assert.equal(stored.subjectId, sessionFirst ? pair.targetSubjectId : pair.sourceSubjectId);
}

async function verifyDoubleMerge(sameKey: boolean) {
  const pair = await seedSubjectMergePair("double-merge");
  const input = await mergeCommand(pair);
  const secondInput = { ...input, idempotencyKey: sameKey ? input.idempotencyKey : randomUUID() };
  const results = await queueTransactions(pair,
    () => mergeWorkspaceSubjects(pair.actorId, input), () => mergeWorkspaceSubjects(pair.actorId, secondInput));
  assert.equal(results[0].status, "fulfilled");
  assertConflict(results[1], ["SUBJECT_MERGE_RETRY_REQUIRED"]);
  if (sameKey) assert.deepEqual(await mergeWorkspaceSubjects(pair.actorId, input), results[0].value);
  assert.equal(await prisma.auditEvent.count({ where: { actorId: pair.actorId, action: "SUBJECT_MERGE_CONFIRMED" } }), 1);
}

async function verifyStageHistory() {
  const pair = await seedSubjectMergePair("stage-history");
  const data = { ownerUserId: pair.actorId, workspaceId: pair.workspaceId, goal: "合成阶段目标",
    startDate: new Date("2026-01-01"), endDate: new Date("2026-01-31"), mode: "maintain" };
  await prisma.stagePlan.createMany({ data: Array.from({ length: 51 }, (_, index) => ({ ...data, name: `历史 ${index}`, status: "completed" })) });
  const current = await prisma.stagePlan.create({ data: { ...data, name: "当前草稿", status: "draft" } });
  const plans = await listStagePlans(pair.actorId);
  assert.equal(plans.filter((plan) => plan.status === "completed").length, 50);
  assert.equal(plans[0]?.id, current.id);
  assert.equal(plans.length, 51);
}

export async function queueTransactions(
  pair: SubjectMergePair, first: () => Promise<unknown>, second: () => Promise<unknown>, workspaceLock = false,
): Promise<PromiseSettledResult<unknown>[]> {
  const ready = barrier();
  const release = barrier();
  // 独立连接持锁，逐个等到 pg_stat_activity 显示真实锁等待后再排下一请求。
  const blocker = prisma.$transaction(async (tx) => {
    if (workspaceLock) await tx.$queryRaw`SELECT id FROM "ExamWorkspace" WHERE id = ${pair.workspaceId} FOR UPDATE`;
    else await lockActorWorkspaceScope(tx, pair.actorId);
    ready.resolve();
    await release.promise;
  }, { timeout: 20_000 });
  const started: Promise<PromiseSettledResult<unknown>>[] = [];
  try {
    await Promise.race([ready.promise, blocker]);
    started.push(settle(first()));
    await waitForBlocked(1, workspaceLock);
    started.push(settle(second()));
    await waitForBlocked(2, workspaceLock);
  } finally {
    release.resolve();
    try { await blocker; } finally { await Promise.all(started); }
  }
  return Promise.all(started);
}

async function waitForBlocked(expected: number, workspaceLock: boolean) {
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    const [row] = workspaceLock
      ? await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) FROM pg_stat_activity
          WHERE datname=current_database() AND wait_event_type='Lock'
            AND query LIKE 'UPDATE "ExamWorkspace" SET "revision" = "revision"%'`
      : await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) FROM pg_locks
          WHERE locktype='advisory' AND classid=${workspaceLockNamespace}::oid AND NOT granted
            AND database=(SELECT oid FROM pg_database WHERE datname=current_database())`;
    if (Number(row?.count) >= expected) return;
    await delay(20);
  }
  throw new Error(`expected ${expected} blocked transactions on ${workspaceLock ? "workspace" : "actor"} lock`);
}

function settle(promise: Promise<unknown>): Promise<PromiseSettledResult<unknown>> {
  return promise.then((value) => ({ status: "fulfilled", value }), (reason) => ({ status: "rejected", reason }));
}
function barrier() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}
function hasCode(code: string) {
  return (error: unknown) => error instanceof ApiError && error.code === code && error.status === 409;
}
function assertConflict(result: PromiseSettledResult<unknown>, codes: string[]) {
  assert.equal(result.status, "rejected");
  if (result.status === "rejected") assert.ok(codes.some((code) => hasCode(code)(result.reason)), String(result.reason));
}
function createTask(pair: SubjectMergePair, actorId: string) {
  return createStudyTask({ idempotencyKey: randomUUID(), subjectId: pair.sourceSubjectId,
    title: "并发新引用", type: "study", priority: "medium", estimatedMinutes: 5 }, actorId);
}
async function mergeCommand(pair: SubjectMergePair) {
  const preview = (await listSubjectDuplicatePreviews(pair.actorId, pair.workspaceId))
    .find((item) => item.recommendedTargetId === pair.targetSubjectId);
  assert.ok(preview);
  return { workspaceId: pair.workspaceId, targetSubjectId: pair.targetSubjectId, sourceSubjectIds: [pair.sourceSubjectId],
    snapshotHash: preview.snapshotHash, expectedWorkspaceRevision: preview.workspaceRevision, idempotencyKey: randomUUID(), confirm: true as const };
}
async function undoCommand(pair: SubjectMergePair) {
  const operation = (await listRecentSubjectMergeOperations(pair.actorId, pair.workspaceId))[0]!;
  return { workspaceId: pair.workspaceId, operationId: operation.id, expectedWorkspaceRevision: operation.workspaceRevision,
    undoSnapshotHash: operation.undoSnapshotHash, idempotencyKey: randomUUID(), confirm: true as const };
}
function danglingTasks(pair: SubjectMergePair) {
  return prisma.studyTask.count({ where: { subject: { workspaceId: pair.workspaceId, archivedAt: { not: null } } } });
}
async function addMember(pair: SubjectMergePair) {
  const member = await prisma.user.create({ data: { email: `v13-member-${randomUUID()}@example.invalid`, passwordHash: "fixture-only" } });
  await prisma.workspaceMembership.createMany({ data: [
    { workspaceId: pair.workspaceId, userId: pair.actorId, role: "OWNER", status: "ACTIVE" },
    { workspaceId: pair.workspaceId, userId: member.id, role: "MEMBER", status: "ACTIVE" },
  ] });
  await prisma.workspaceSelection.createMany({ data: [pair.actorId, member.id].map((userId) => ({ userId, workspaceId: pair.workspaceId })) });
  return member.id;
}
async function withMemberMode(enabled: boolean, run: () => Promise<void>) {
  const before = [process.env.AUTH_MULTI_USER_ENABLED, process.env.AUTH_RBAC_ENABLED];
  try {
    process.env.AUTH_MULTI_USER_ENABLED = String(enabled);
    process.env.AUTH_RBAC_ENABLED = String(enabled);
    await run();
  } finally {
    for (const [index, key] of ["AUTH_MULTI_USER_ENABLED", "AUTH_RBAC_ENABLED"].entries()) {
      if (before[index] === undefined) delete process.env[key]; else process.env[key] = before[index];
    }
  }
}
