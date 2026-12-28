import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../packages/db/src/index";
import { ApiError } from "../../apps/web/lib/api/responses";
import { listSubjectDuplicatePreviews } from "../../apps/web/lib/study/subject-duplicate-query-service";
import { mergeWorkspaceSubjects } from "../../apps/web/lib/study/subject-merge-service";
import { listRecentSubjectMergeOperations, undoWorkspaceSubjectMerge } from "../../apps/web/lib/study/subject-merge-undo-service";
import { assertCompleteGraphSubject, seedCompleteSubjectMergeGraph, seedSubjectMergePair } from "./v13-subject-merge-runtime-fixture";

export const subjectMergeCapacityChecks: Array<[string, () => Promise<void>]> = [
  ["merge_51_sources_exact_undo", () => verifyCapacity(51)],
  ["merge_200_sources_exact_undo", () => verifyCapacity(200)],
  ["merge_201_sources_rejected_before_write", verifyOverLimit],
  ["transitive_51_sources_stay_atomic", () => verifyCapacity(51, true)],
];

async function fixtureFor(count: number, transitive = false) {
  const fixture = await seedCompleteSubjectMergeGraph(await seedSubjectMergePair(`capacity-${count}`));
  const extras = Array.from({ length: count - 1 }, (_, index) => ({
    id: randomUUID(), workspaceId: fixture.workspaceId, color: "#14b8a6", sortOrder: index + 3,
    name: transitive ? "分析" : "数学",
    stableKey: transitive && index === 0 ? "CAPACITY-BRIDGE" : `capacity-${index}`,
  }));
  if (transitive) await prisma.subject.update({ where: { id: fixture.sourceSubjectId }, data: { stableKey: "capacity-bridge" } });
  await prisma.subject.createMany({ data: extras });
  const tasks = extras.map((subject) => ({ id: randomUUID(), subjectId: subject.id,
    ownerUserId: fixture.actorId, title: "容量合成任务", type: "study", status: "TODO" as const,
    priority: "MEDIUM" as const, estimatedMinutes: 5, plannedDate: new Date("2026-09-04T00:00:00Z"),
  }));
  await prisma.studyTask.createMany({ data: tasks });
  const preview = (await listSubjectDuplicatePreviews(fixture.actorId, fixture.workspaceId))[0]!;
  assert.equal(preview.subjects.length, count + 1);
  assert.equal(preview.recommendedTargetId, fixture.targetSubjectId);
  if (transitive) assert.ok(preview.reasons.some((reason) => reason.code === "NORMALIZED_STABLE_KEY"));
  const command = { workspaceId: fixture.workspaceId, targetSubjectId: fixture.targetSubjectId,
    sourceSubjectIds: [fixture.sourceSubjectId, ...extras.map((subject) => subject.id)],
    snapshotHash: preview.snapshotHash, expectedWorkspaceRevision: preview.workspaceRevision,
    idempotencyKey: randomUUID(), confirm: true as const,
  };
  return { fixture, tasks, command };
}

async function verifyCapacity(count: number, transitive = false): Promise<void> {
  const { fixture, tasks, command } = await fixtureFor(count, transitive);
  await assert.rejects(() => mergeWorkspaceSubjects(fixture.actorId, { ...command, sourceSubjectIds: command.sourceSubjectIds.slice(0, 50) }),
    (error: unknown) => error instanceof ApiError && error.code === "SUBJECT_MERGE_SNAPSHOT_CONFLICT");
  const start = performance.now();
  const merged = await mergeWorkspaceSubjects(fixture.actorId, command);
  const mergeMs = Math.round(performance.now() - start);
  assert.equal(merged.archivedSubjectIds.length, count);
  assert.equal(merged.migratedReferenceCounts.studyTasks, count);
  assert.deepEqual(await mergeWorkspaceSubjects(fixture.actorId, command), merged);
  await assertCompleteGraphSubject(fixture, fixture.targetSubjectId, false);
  assert.equal(await prisma.studyTask.count({ where: { id: { in: tasks.map((task) => task.id) }, subjectId: fixture.targetSubjectId } }), tasks.length);
  const operation = (await listRecentSubjectMergeOperations(fixture.actorId, fixture.workspaceId)).find((row) => row.id === merged.operationId)!;
  assert.equal(operation.status, "AVAILABLE");
  const undoStart = performance.now();
  const undone = await undoWorkspaceSubjectMerge(fixture.actorId, {
    workspaceId: fixture.workspaceId, operationId: operation.id, expectedWorkspaceRevision: operation.workspaceRevision,
    undoSnapshotHash: operation.undoSnapshotHash, idempotencyKey: randomUUID(), confirm: true,
  });
  const undoMs = Math.round(performance.now() - undoStart);
  assert.equal(undone.restoredSubjectIds.length, count);
  await assertCompleteGraphSubject(fixture, fixture.sourceSubjectId, true);
  const restored = await prisma.studyTask.findMany({ where: { id: { in: tasks.map((task) => task.id) } }, select: { id: true, subjectId: true } });
  const origins = new Map<string, string>(tasks.map((task) => [task.id, task.subjectId]));
  assert.equal(restored.length, tasks.length);
  for (const task of restored) assert.equal(task.subjectId, origins.get(task.id));
  assert.equal(await prisma.subject.count({ where: { id: { in: command.sourceSubjectIds }, archivedAt: null } }), count);
  assert.ok(mergeMs < 5_000 && undoMs < 5_000, "capacity sample must fit existing transaction timeout");
  console.log(JSON.stringify({ capacity: count, transitive, mergeMs, undoMs, fullGraphAndExtraTasksVerified: true }));
}

async function verifyOverLimit(): Promise<void> {
  const { fixture, command } = await fixtureFor(201);
  const before = await prisma.auditEvent.count();
  await assert.rejects(() => mergeWorkspaceSubjects(fixture.actorId, command),
    (error: unknown) => error instanceof ApiError && error.code === "SUBJECT_MERGE_SOURCE_LIMIT");
  assert.equal(await prisma.auditEvent.count(), before);
  assert.equal(await prisma.subject.count({ where: { workspaceId: fixture.workspaceId, archivedAt: { not: null } } }), 0);
  assert.equal((await prisma.examWorkspace.findUniqueOrThrow({ where: { id: fixture.workspaceId } })).revision, command.expectedWorkspaceRevision);
  await assertCompleteGraphSubject(fixture, fixture.sourceSubjectId, true);
}
