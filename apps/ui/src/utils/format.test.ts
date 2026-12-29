import assert from "node:assert/strict";
import test from "node:test";
import {
  computeElapsedSecs,
  formatMinutesBrief,
  formatStopwatch,
  resolveDeviceTier,
  splitLatexSegments,
} from "./format";

test("splitLatexSegments parses inline and display LaTeX expressions cleanly", () => {
  const input = "已知 $x \\to 0$，则 $$\\ln(1+x)=x-\\frac{x^2}{2}$$ 成立。";
  const parts = splitLatexSegments(input);
  assert.deepEqual(parts, [
    { kind: "text", content: "已知 " },
    { kind: "inline", content: "x \\to 0" },
    { kind: "text", content: "，则 " },
    { kind: "display", content: "\\ln(1+x)=x-\\frac{x^2}{2}" },
    { kind: "text", content: " 成立。" },
  ]);
});

test("formatStopwatch and computeElapsedSecs handle paused and running focus timers", () => {
  assert.equal(formatStopwatch(0), "00:00");
  assert.equal(formatStopwatch(1505), "25:05");
  assert.equal(formatStopwatch(3665), "01:01:05");
  assert.equal(formatMinutesBrief(45), "45m");
  assert.equal(formatMinutesBrief(150), "2h 30m");

  const running = computeElapsedSecs(
    {
      id: "s1",
      workspaceId: "w1",
      subjectId: "sub1",
      taskId: null,
      status: "running",
      goalMinutes: 45,
      accumulatedSecs: 120,
      startedAt: "2026-12-29T08:00:00Z",
      lastResumedAt: "2026-12-29T08:00:00Z",
      endedAt: null,
      understanding: null,
      summary: null,
      updatedHlc: "",
      deleted: false,
    },
    Date.parse("2026-12-29T08:01:30Z"),
  );
  assert.equal(running, 210);
});

test("resolveDeviceTier splits mobile, tablet (iPad), and desktop breakpoints", () => {
  assert.equal(resolveDeviceTier(390), "mobile");
  assert.equal(resolveDeviceTier(820), "tablet");
  assert.equal(resolveDeviceTier(1024), "desktop");
  assert.equal(resolveDeviceTier(1440), "desktop");
});
