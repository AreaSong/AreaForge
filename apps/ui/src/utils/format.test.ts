import assert from "node:assert/strict";
import test from "node:test";
import { getBreadcrumbTrail, normalizeRoutePath, resolveWorkbench } from "../navigation/routes";
import { computeElapsedSecs, formatStopwatch, resolveDeviceTier, splitLatexSegments } from "./format";

test("splitLatexSegments parses inline and display LaTeX expressions cleanly", () => {
  const segs = splitLatexSegments("已知 $f(x)=x^2$，则 $$\\int_0^1 x^2 dx = \\frac{1}{3}$$ 成立。");
  assert.equal(segs.length, 5);
  assert.equal(segs[1].kind, "inline");
  assert.equal(segs[1].content, "f(x)=x^2");
  assert.equal(segs[3].kind, "display");
  assert.equal(segs[3].content, "\\int_0^1 x^2 dx = \\frac{1}{3}");
});

test("formatStopwatch and computeElapsedSecs handle paused and running focus timers", () => {
  assert.equal(formatStopwatch(125), "02:05");
  assert.equal(formatStopwatch(3661), "01:01:01");

  const paused = {
    id: "s1",
    workspaceId: "w1",
    subjectId: "sub1",
    taskId: null,
    status: "paused" as const,
    mode: "spec45" as const,
    goalMinutes: 45,
    accumulatedSecs: 900,
    effectiveSecs: 0,
    startedAt: "2026-01-01T00:00:00Z",
    lastResumedAt: null,
    endedAt: null,
    understanding: null,
    summary: null,
    updatedHlc: "1",
    deleted: false,
  };
  assert.equal(computeElapsedSecs(paused, Date.parse("2026-01-01T01:00:00Z")), 900);

  const running = {
    ...paused,
    status: "running" as const,
    lastResumedAt: "2026-01-01T00:10:00Z",
  };
  assert.equal(computeElapsedSecs(running, Date.parse("2026-01-01T00:10:45Z")), 945);
});

test("resolveDeviceTier splits mobile, tablet (iPad), and desktop breakpoints", () => {
  assert.equal(resolveDeviceTier(390), "mobile");
  assert.equal(resolveDeviceTier(820), "tablet");
  assert.equal(resolveDeviceTier(1440), "desktop");
});

test("canonical routes resolve workbenches and breadcrumb trails accurately", () => {
  assert.equal(normalizeRoutePath("#/knowledge/canvas"), "/knowledge/canvas");
  assert.equal(resolveWorkbench("/knowledge/mistakes").id, "knowledge");
  assert.equal(resolveWorkbench("/roadmap/reviews/daily").id, "roadmap");
  const trail = getBreadcrumbTrail("/roadmap/reviews/daily");
  assert.equal(trail.length, 2);
  assert.equal(trail[0].label, "路线");
  assert.equal(trail[1].label, "晚间复盘");
});
