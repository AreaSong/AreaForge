import assert from "node:assert/strict";
import test from "node:test";
import type { KnowledgeRetestListItemDto } from "@/lib/contracts/knowledge-retest";
import type { StagePlanDto } from "@/lib/contracts/stage";
import { computeGanttTimeBounds, computeStageGanttSpan } from "./roadmap/roadmap-gantt-utils";
import { buildPendingTestQueue } from "./test/test-support";

console.log(JSON.stringify({ TZ: process.env.TZ, actualTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }));
const now = new Date("2026-10-06T06:00:00Z");

function retest(scheduledAt: string): KnowledgeRetestListItemDto {
  return {
    id: "synthetic", revision: 1, title: "日期边界合成复测", method: "BLIND_PROVE",
    status: "DRAFT", result: null, scheduledAt, testedAt: null, nextDueAt: null,
    summary: null, pointCount: 1, pointTitles: ["日期边界"], timerSessionId: null,
  };
}

test("阶段日期标签保留用户选择的上海自然日", () => {
  const stage: StagePlanDto = {
    id: "synthetic", revision: 1, name: "日期边界阶段", goal: "验证日期标签", mode: "maintain",
    startDate: "2026-10-05T16:00:00.000Z", endDate: "2026-11-04T16:00:00.000Z",
    status: "active", createdAt: now.toISOString(), updatedAt: now.toISOString(),
  };
  const bounds = computeGanttTimeBounds([stage], [], now);
  const span = computeStageGanttSpan(stage, bounds, now);
  assert.equal(span.startDateFormatted, "10/06");
  assert.equal(span.endDateFormatted, "11/05");
});

test("上海今日零点复测为今日到期", () => {
  assert.equal(buildPendingTestQueue([retest("2026-10-05T16:00:00Z")], [], now)[0].dueStatus, "due_today");
});

test("上海次日零点复测归入未来到期", () => {
  assert.equal(buildPendingTestQueue([retest("2026-10-06T16:00:00Z")], [], now)[0].dueStatus, "upcoming");
});

test("复测逾期及未来天数按自然日期差计算，忽略非零时刻", () => {
  const cases = [
    ["2026-10-04T23:30:00+08:00", "逾期 2 天"],
    ["2026-10-05T23:59:59+08:00", "逾期 1 天"],
    ["2026-10-07T23:30:00+08:00", "1 天后到期"],
  ];
  for (const [date, text] of cases) assert.equal(buildPendingTestQueue([retest(date)], [], now)[0].dueText, text);
});
