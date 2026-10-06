import assert from "node:assert/strict";
import test from "node:test";
import { EXAM_WORKSPACE_LIMITS, getFirstUseTakeoverGroupImpact, materializeFirstUseTemplateSelection, nextAvailableGeneratedKey, nextFirstUseDraftId, restoreFirstUseDraftRows, validateFirstUseRows, workspaceSetupErrorMessage } from "./first-use";

test("首次设置按创建 API 上限校验科目和分组，不丢弃越界草稿", () => {
  const subject = { id: "s", name: "科目", stableKey: "subject", color: "#14b8a6", groupStableKey: null };
  const group = { id: "g", name: "分组", stableKey: "group" };
  for (const kind of ["subject", "group"] as const) {
    for (const field of ["name", "stableKey"] as const) {
      const limit = kind === "subject"
        ? field === "name" ? EXAM_WORKSPACE_LIMITS.subjectNameMaxLength : EXAM_WORKSPACE_LIMITS.subjectStableKeyMaxLength
        : field === "name" ? EXAM_WORKSPACE_LIMITS.groupNameMaxLength : EXAM_WORKSPACE_LIMITS.groupStableKeyMaxLength;
      const input = { subjects: [{ ...subject }], groups: [{ ...group }] };
      const row = kind === "subject" ? input.subjects[0] : input.groups[0];
      row[field] = "字".repeat(limit + 1);
      assert.equal(validateFirstUseRows(input).valid, false);
      assert.match(validateFirstUseRows(input).issue!, new RegExp(`不能超过 ${limit}`));
      assert.equal(row[field].length, limit + 1);
      row[field] = ` ${"字".repeat(limit)} `;
      assert.equal(validateFirstUseRows(input).valid, true);
    }
  }
  assert.match(workspaceSetupErrorMessage("INVALID_REQUEST"), /核对.*草稿已保留/);
});

test("活动计时阻止新建工作区时解释恢复步骤并保留草稿", () => {
  assert.equal(workspaceSetupErrorMessage("ACTIVE_SESSION_BLOCKS_WORKSPACE_SWITCH"),
    "请先结束当前学习活动，再确认新工作区。当前设置草稿已保留。");
});

test("首次设置网络或内部错误不误报未保存，重放冲突给出核对入口", () => {
  for (const code of [undefined, "INTERNAL_ERROR"]) {
    assert.match(workspaceSetupErrorMessage(code), /未能确认保存结果.*草稿已保留/);
    assert.doesNotMatch(workspaceSetupErrorMessage(code), /尚未保存|设置未完成/);
  }
  assert.match(workspaceSetupErrorMessage("WORKSPACE_CREATE_SELECTION_CHANGED"), /设置已保存.*不会自动切回/);
  assert.match(workspaceSetupErrorMessage("WORKSPACE_CREATE_IDEMPOTENCY_CONFLICT"), /刷新核对.*草稿仍保留/);
});

test("修改内部标识、删除与恢复草稿均保持独立行身份", () => {
  for (const kind of ["subject", "group"] as const) {
    const rows = [{ id: `draft:${kind}-1`, stableKey: "custom-a", name: "已有输入" }];
    const added = { id: nextFirstUseDraftId(kind, rows), stableKey: nextAvailableGeneratedKey(kind, rows.map(row => row.stableKey)), name: "新行" };
    assert.notEqual(added.id, rows[0].id);
    assert.deepEqual([...rows, added].filter(row => row.id !== added.id), rows);
    const restored = restoreFirstUseDraftRows(kind, [...rows, { ...added, id: rows[0].id }, { ...added, id: `draft:${kind}-2` }]);
    assert.equal(new Set(restored.map(row => row.id)).size, 3);
    assert.deepEqual(restored.map(({ name, stableKey }) => ({ name, stableKey })), [...rows, added, added].map(({ name, stableKey }) => ({ name, stableKey })));
    assert.deepEqual(restoreFirstUseDraftRows(kind, restored), restored);
  }
});

test("模板行改名改标识后重选模板不会复用身份或覆盖原输入", () => {
  const first = materializeFirstUseTemplateSelection({ subjects: [], groups: [], templateId: "computer-science-408" });
  first.subjects[0] = { ...first.subjects[0], stableKey: "custom-subject", name: "自定义科目" };
  first.groups[0] = { ...first.groups[0], stableKey: "custom-group", name: "自定义组" };
  const second = materializeFirstUseTemplateSelection({ ...first, templateId: "computer-science-408" });
  assert.equal(new Set(second.subjects.map(row => row.id)).size, second.subjects.length);
  assert.equal(new Set(second.groups.map(row => row.id)).size, second.groups.length);
  assert.deepEqual(second.subjects[0], first.subjects[0]);
  assert.deepEqual(second.groups[0], first.groups[0]);
});

test("未选模板的旧科目接管明确预览新增分组，并按组去重", () => {
  const impact = getFirstUseTakeoverGroupImpact({
    groups: [], subjects: [], takeoverSubjects: [
      { name: "旧数据结构", legacyCode: "DATA_STRUCTURE" },
      { name: "旧网络", legacyCode: "COMPUTER_NETWORK" },
      { name: "旧数学", legacyCode: "MATH" },
      { name: "自定义", legacyCode: null },
      { name: "未知", legacyCode: "UNKNOWN" },
    ],
  });
  assert.deepEqual(impact, [
    { stableKey: "408", name: "408", additional: true, subjectNames: ["旧数据结构", "旧网络"] },
    { stableKey: "common", name: "公共课", additional: true, subjectNames: ["旧数学"] },
  ]);
});

test("接管预览使用本次配置的组名，不改草稿或凭模板补科目", () => {
  const groups = [{ id: "g", stableKey: "408", name: " 自定义计算研究 " }];
  const subjects = [{ id: "s", stableKey: "method", name: "研究方法", color: "#14b8a6", groupStableKey: "408" }];
  assert.deepEqual(getFirstUseTakeoverGroupImpact({ groups, subjects, takeoverSubjects: [{ name: "旧数据结构", legacyCode: "DATA_STRUCTURE" }] }), [
    { stableKey: "408", name: "自定义计算研究", additional: false, subjectNames: ["旧数据结构"] },
  ]);
  assert.equal(groups[0].name, " 自定义计算研究 ");
  assert.equal(subjects.length, 1);
  assert.deepEqual(getFirstUseTakeoverGroupImpact({ groups, subjects, takeoverSubjects: [] }), []);
});
