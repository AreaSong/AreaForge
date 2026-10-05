import assert from "node:assert/strict";
import test from "node:test";
import { EXAM_WORKSPACE_LIMITS } from "../../../packages/core/src/index";
import { validateFirstUseRows, workspaceSetupErrorMessage } from "../../../apps/web/lib/workspace/first-use";

// 记录期望契约的失败，不改产品实现，不连接数据库。
const subject = { id: "acceptance-subject", stableKey: "custom", name: "自定义科目", color: "#14b8a6", groupStableKey: null };
const group = { id: "acceptance-group", stableKey: "group", name: "自定义分组" };
for (const [field, limit] of [["name", EXAM_WORKSPACE_LIMITS.subjectNameMaxLength], ["stableKey", EXAM_WORKSPACE_LIMITS.subjectStableKeyMaxLength]] as const) {
  test(`首次设置应在确认前阻断超长科目 ${field}`, () => {
    const result = validateFirstUseRows({ subjects: [{ ...subject, [field]: "a".repeat(limit + 1) }], groups: [] });
    assert.equal(result.valid, false, `API 上限 ${limit}，客户端不应接受 ${limit + 1} 字符`);
  });
}
for (const [field, limit] of [["name", EXAM_WORKSPACE_LIMITS.groupNameMaxLength], ["stableKey", EXAM_WORKSPACE_LIMITS.groupStableKeyMaxLength]] as const) {
  test(`首次设置应在确认前阻断超长分组 ${field}`, () => {
    const result = validateFirstUseRows({ subjects: [subject], groups: [{ ...group, [field]: "a".repeat(limit + 1) }] });
    assert.equal(result.valid, false, `API 上限 ${limit}，客户端不应接受 ${limit + 1} 字符`);
  });
}
test("首次设置非法输入应提供可读的恢复信息", () => {
  assert.notEqual(workspaceSetupErrorMessage("INVALID_REQUEST"), "INVALID_REQUEST");
});
