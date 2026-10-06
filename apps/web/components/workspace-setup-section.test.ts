import assert from "node:assert/strict";
import test from "node:test";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { WorkspaceSetupSection } from "./workspace-setup-section";

const noop = () => {};
function props(): ComponentProps<typeof WorkspaceSetupSection> {
  return {
    step: "takeover", setStep: noop, name: "自定义", setName: noop, stableKey: "custom", setStableKey: noop,
    targetExamDate: "", setTargetExamDate: noop, subjects: [], setSubjects: noop, groups: [], setGroups: noop,
    templateIds: [], setTemplateIds: noop, canProceed: true, canCreateWithoutTakeover: false, pending: false, onComplete: noop,
    takeover: { eligibleCount: 1, unresolvedCount: 0, crossOwnerBlockedCount: 0, affectedDateCount: 0, affectedPeriodCount: 0,
      eligibleSubjectIds: ["legacy"], unresolvedSubjectIds: [], eligibleSubjects: [{ id: "legacy", stableKey: "old", name: "旧数据结构", legacyCode: "DATA_STRUCTURE" }] },
  };
}

test("旧科目确认页在提交按钮前披露未选模板也会新增的组", () => {
  const html = renderToStaticMarkup(createElement(WorkspaceSetupSection, props()));
  assert.match(html, /旧科目分组影响/);
  assert.match(html, /即使未选择模板/);
  assert.match(html, /额外创建分组/);
  assert.ok(html.indexOf("额外创建分组") < html.indexOf("沿用已有数据并完成"));
});

test("确认页区分本次配置组，缺少可接管科目时不声称新增组", () => {
  const input = props();
  input.groups = [{ id: "g", stableKey: "408", name: "算法研究" }];
  const html = renderToStaticMarkup(createElement(WorkspaceSetupSection, input));
  assert.match(html, /算法研究/);
  assert.match(html, /使用本次已配置分组/);
  assert.doesNotMatch(html, /额外创建分组/);
  input.takeover = null;
  assert.doesNotMatch(renderToStaticMarkup(createElement(WorkspaceSetupSection, input)), /旧科目分组影响/);
});
