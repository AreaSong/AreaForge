import assert from "node:assert/strict";
import test from "node:test";
import { ApiHttpError } from "../bridge/transport";
import { parseAttachmentMeta } from "../bridge/transport-parity";
import { getBreadcrumbTrail, normalizeRoutePath, resolveWorkbench } from "../navigation/routes";
import { computeElapsedSecs, formatStopwatch, resolveDeviceTier, splitLatexSegments } from "./format";
import { isWithinQuietHours } from "./notifications";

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

  const importTrail = getBreadcrumbTrail("/knowledge/imports");
  assert.equal(importTrail[1]?.label, "学习树导入");

  const sysTrail = getBreadcrumbTrail("/settings/system");
  assert.equal(sysTrail[1]?.label, "系统与更新");

  const practiceTrail = getBreadcrumbTrail("/knowledge/mistakes/practice");
  assert.equal(practiceTrail.length, 3);
  assert.equal(practiceTrail[2]?.label, "错题专项练习");
});

test("parseAttachmentMeta and ApiHttpError preserve metadata and HTTP status", () => {
  const sha = "a".repeat(64);
  const parsed = parseAttachmentMeta(
    `/api/attachments/${sha}#name=${encodeURIComponent("408讲义.pdf")}&mime=${encodeURIComponent("application/pdf")}`,
  );
  assert.equal(parsed.sha256, sha);
  assert.equal(parsed.fileName, "408讲义.pdf");
  assert.equal(parsed.mimeType, "application/pdf");

  const err = new ApiHttpError("未授权", 401);
  assert.equal(err.status, 401);
  assert.equal(err.message, "未授权");
});

test("isWithinQuietHours supports overnight and daytime quiet windows", () => {
  assert.equal(isWithinQuietHours("23:45", "23:30", "07:00"), true);
  assert.equal(isWithinQuietHours("02:15", "23:30", "07:00"), true);
  assert.equal(isWithinQuietHours("09:00", "23:30", "07:00"), false);
  assert.equal(isWithinQuietHours("13:00", "12:00", "14:00"), true);
  assert.equal(isWithinQuietHours("15:00", "12:00", "14:00"), false);
});
