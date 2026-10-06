import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SettingsWorkspaceCapacityCard } from "./settings-workspace-capacity";

test("设置总览以上海自然日显示目标考日，兼容 DTO 字符串和 Date", () => {
  const metrics = { activeSubjectCount: 0, syllabusNodeCount: 0, knowledgePointCount: 0, noteCount: 0,
    mistakeCount: 0, sessionCount: 0, totalSessionMinutes: 0, totalEffectiveMinutes: 0,
    totalSessionHoursFormatted: "0", attachmentCount: 0, totalAttachmentBytes: 0, totalAttachmentBytesFormatted: "0 B" };
  for (const targetExamDate of ["2027-12-17T16:00:00.000Z", new Date("2027-12-17T16:00:00.000Z")]) {
    const html = renderToStaticMarkup(createElement(SettingsWorkspaceCapacityCard, { workspace: { name: "自定义", targetExamDate }, metrics }));
    assert.ok(html.includes("2027-12-18"));
    assert.ok(!html.includes("2027-12-17"));
  }
});
