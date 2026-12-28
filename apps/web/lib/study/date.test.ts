import assert from "node:assert/strict";
import test from "node:test";
import { getStudyWeekRange, daysUntil } from "./date";

test("study week uses Shanghai Monday through Sunday across UTC boundaries", () => {
  const mondayMorning = getStudyWeekRange(new Date("2026-08-31T00:30:00+08:00"));
  assert.equal(mondayMorning.key, "2026-08-31");
  assert.equal(mondayMorning.start.toISOString(), "2026-08-30T16:00:00.000Z");
  assert.equal(mondayMorning.end.toISOString(), "2026-09-06T16:00:00.000Z");

  const sundayNight = getStudyWeekRange(new Date("2026-09-06T23:59:59+08:00"));
  assert.equal(sundayNight.key, "2026-08-31");
  assert.equal(sundayNight.start.toISOString(), mondayMorning.start.toISOString());
});

test("study week rolls over at Shanghai midnight on Monday", () => {
  const before = getStudyWeekRange(new Date("2026-09-06T23:59:59+08:00"));
  const after = getStudyWeekRange(new Date("2026-09-07T00:00:00+08:00"));
  assert.equal(before.key, "2026-08-31");
  assert.equal(after.key, "2026-09-07");
});

test("当天09时考试的剩余自然日为0", () => {
  assert.equal(daysUntil(new Date("2026-10-06T01:00:00Z"), new Date("2026-10-06T06:00:00Z")), 0);
});

test("倒计时跨月年边界按上海自然日，过去日期归零", () => {
  const yearEnd = new Date("2026-12-31T23:59:00+08:00");
  assert.equal(daysUntil(new Date("2027-01-01T09:00:00+08:00"), yearEnd), 1);
  assert.equal(daysUntil(new Date("2026-12-31T00:00:00+08:00"), yearEnd), 0);
  assert.equal(daysUntil(new Date("2026-12-30T23:59:00+08:00"), yearEnd), 0);
});
