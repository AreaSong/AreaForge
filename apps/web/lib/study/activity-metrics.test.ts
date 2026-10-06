import assert from "node:assert/strict";
import test from "node:test";
import { activityBucket, aggregateActivityBreakdown, isStudyActivity } from "./activity-metrics";

test("学习指标使用活动分类，保留历史学习且不混入复习/模拟", () => {
  const cases = [
    [{}, "study"], [{ activityKind: null, activityMode: null }, "study"],
    [{ activityKind: "STUDY", activityMode: "FREE_STUDY" }, "study"],
    [{ activityKind: "REVIEW", activityMode: "KNOWLEDGE_REVIEW" }, "review"],
    [{ activityKind: "REVIEW", activityMode: "RETEST" }, "review"],
    [{ activityKind: "STUDY", activityMode: "RETEST" }, "review"],
    [{ activityKind: "STUDY", activityMode: "KNOWLEDGE_REVIEW" }, "review"],
    [{ activityKind: "TEST", activityMode: "SIMULATION" }, "test"],
    [{ activityKind: "STUDY", activityMode: "SIMULATION" }, "test"],
    [{ activityKind: "REVIEW", activityMode: "SIMULATION" }, "test"],
    [{ activityKind: "TEST", activityMode: "FREE_STUDY" }, "test"],
  ] as const;
  for (const [input, bucket] of cases) {
    assert.equal(activityBucket(input), bucket);
    assert.equal(isStudyActivity(input), bucket === "study");
  }
});

test("筛选学习不会丢失独立复习/检验指标，也不会把低转化计为有效学习", () => {
  const sessions = [
    { activityKind: "STUDY", effectiveMinutes: 20, isEffective: true },
    { activityKind: "STUDY", effectiveMinutes: 5, isEffective: false },
    { activityKind: "REVIEW", effectiveMinutes: 60, isEffective: true },
    { activityKind: "TEST", effectiveMinutes: 90, isEffective: true },
  ];
  assert.deepEqual(sessions.filter(isStudyActivity), sessions.slice(0, 2));
  const metrics = aggregateActivityBreakdown(sessions);
  assert.equal(metrics.studyMinutes, 25);
  assert.equal(metrics.effectiveStudyMinutes, 20);
  assert.equal(metrics.reviewMinutes, 60);
  assert.equal(metrics.testMinutes, 90);
  assert.equal(metrics.totalMinutes, 175);
});
