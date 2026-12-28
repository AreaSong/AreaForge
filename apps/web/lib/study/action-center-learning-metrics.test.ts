import assert from "node:assert/strict";
import test from "node:test";
import { aggregateSubjectStudyMinutes } from "./action-center-learning-metrics";

test("历史科目投入保留归档科目，按ID聚合且排除复习、模拟和无效学习", () => {
  const session = { subjectId: "archived", subject: { name: "历史自定义科目", archivedAt: "2026-10-06" }, effectiveMinutes: 12, isEffective: true };
  assert.deepEqual(aggregateSubjectStudyMinutes([
    session, { ...session, effectiveMinutes: 8 },
    { ...session, effectiveMinutes: 80, activityMode: "RETEST" },
    { ...session, effectiveMinutes: 90, activityMode: "SIMULATION" },
    { ...session, effectiveMinutes: 10, isEffective: false },
    { ...session, subjectId: "other", subject: { name: "历史自定义科目" }, effectiveMinutes: 5 },
  ]), [
    { subjectId: "archived", title: "历史自定义科目", effectiveMinutes: 20 },
    { subjectId: "other", title: "历史自定义科目", effectiveMinutes: 5 },
  ]);
  assert.deepEqual(aggregateSubjectStudyMinutes([]), []);
});
