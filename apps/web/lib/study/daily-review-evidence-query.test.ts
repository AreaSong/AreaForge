import assert from "node:assert/strict";
import test from "node:test";
import { listCurrentStudySessionEvidenceReceipts } from "./daily-review-facts-service";

test("今日和复盘共用批量有效回执查询：同段多卡片、跨类型和失效源", async () => {
  const calls: Array<[string, unknown]> = [];
  const receipts = [
    { evidenceType: "note", evidenceId: "n1", label: "旧标题" },
    { evidenceType: "note", evidenceId: "n2", label: "第二张" },
    { evidenceType: "note", evidenceId: "gone", label: "已归档" },
    { evidenceType: "mistake", evidenceId: "n1", label: "同 ID 不同类型" },
    { evidenceType: "retest", evidenceId: "r1", label: "复测" },
    { evidenceType: "invalid", evidenceId: "invalid", label: "坏回执" },
  ];
  const rows = { note: [{ id: "n1", title: "现标题" }, { id: "n2", title: "第二张" }], mistake: [], masteryRetest: [{ id: "r1" }] };
  const client = Object.fromEntries(["auditEvent", "note", "mistake", "masteryRetest"].map(model => [model, {
    findMany: async (query: unknown) => { calls.push([model, query]); return model === "auditEvent" ? receipts.map(metadata => ({ metadata })) : rows[model as keyof typeof rows]; },
  }])) as unknown as Parameters<typeof listCurrentStudySessionEvidenceReceipts>[3];
  assert.deepEqual(await listCurrentStudySessionEvidenceReceipts("actor", "workspace", ["s1", "s2"], client), [
    { ...receipts[0], label: "现标题" }, receipts[1], receipts[4],
  ]);
  assert.equal(calls.length, 4);
  assert.deepEqual(calls[0][1], { where: { actorId: "actor", action: "STUDY_SESSION_EVIDENCE_LINKED", entityType: "StudySession", entityId: { in: ["s1", "s2"] } }, orderBy: { createdAt: "asc" }, select: { metadata: true } });
  calls.length = 0;
  assert.deepEqual(await listCurrentStudySessionEvidenceReceipts("actor", "workspace", [], client), []);
  assert.equal(calls.length, 0);
});
