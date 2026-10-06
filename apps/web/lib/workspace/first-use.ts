import {
  EXAM_WORKSPACE_LIMITS,
  findExamTemplateSubjectByLegacyCode,
  getExamTemplate,
  materializeExamTemplate,
} from "@areaforge/core";

export { EXAM_WORKSPACE_LIMITS };

export interface FirstUseTakeoverSubject {
  legacyCode: string | null;
  stableKey?: string;
  name?: string;
}

export interface FirstUseSubjectInput {
  stableKey: string;
  name: string;
  color: string;
  sortOrder: number;
  groupStableKey?: string | null;
}

export interface FirstUseGroupInput {
  stableKey: string;
  name: string;
  sortOrder: number;
}

export interface FirstUseSubjectDraft {
  id: string;
  stableKey: string;
  name: string;
  color: string;
  groupStableKey: string | null;
}

export interface FirstUseGroupDraft {
  id: string;
  stableKey: string;
  name: string;
}

export interface FirstUseRowsValidation {
  valid: boolean;
  issue: string | null;
  configuredSubjectCount: number;
  configuredGroupCount: number;
}

export function canUseTakeoverPreview(preview: unknown): boolean {
  return preview !== null && preview !== undefined;
}

export function hasConfiguredFirstUseRows(input: {
  subjects: Array<Pick<FirstUseSubjectDraft, "stableKey" | "name">>;
  templateIds?: string[];
}): boolean {
  return input.subjects.some((subject) => Boolean(subject.stableKey.trim() && subject.name.trim()));
}

export function canProceedFromFirstUseRows(input: {
  subjects: Array<Pick<FirstUseSubjectDraft, "stableKey" | "name">>;
  templateIds?: string[];
  eligibleTakeoverCount: number;
}): boolean {
  return hasConfiguredFirstUseRows(input) || input.eligibleTakeoverCount > 0;
}

export function nextAvailableGeneratedKey(
  prefix: "subject" | "group" | "workspace",
  stableKeys: Iterable<string>,
): string {
  const used = new Set(stableKeys);
  let suffix = 1;
  while (used.has(`${prefix}-${suffix}`)) suffix += 1;
  return `${prefix}-${suffix}`;
}

function uniqueText(value: string): string {
  return value.trim().toLocaleLowerCase();
}

export function nextFirstUseDraftId(prefix: "subject" | "group", rows: Array<{ id: string }>): string {
  const used = new Set(rows.map((row) => row.id));
  let suffix = 1;
  while (used.has(`draft:${prefix}-${suffix}`)) suffix += 1;
  return `draft:${prefix}-${suffix}`;
}

// 旧草稿可能已经含有重复 ID；恢复时只修复行身份，保留用户填写的全部字段。
export function restoreFirstUseDraftRows<T extends { id: string }>(prefix: "subject" | "group", rows: T[]): T[] {
  const reserved = [...rows];
  const seen = new Set<string>();
  return rows.map((row) => {
    const id = row.id && !seen.has(row.id) ? row.id : nextFirstUseDraftId(prefix, reserved);
    seen.add(id);
    reserved.push({ ...row, id });
    return { ...row, id };
  });
}

function hasDuplicate(values: string[]): boolean {
  const normalized = values.map(uniqueText).filter(Boolean);
  return new Set(normalized).size !== normalized.length;
}

export function materializeFirstUseTemplateSelection(input: {
  subjects: FirstUseSubjectDraft[];
  groups: FirstUseGroupDraft[];
  templateId: string;
}): { subjects: FirstUseSubjectDraft[]; groups: FirstUseGroupDraft[] } {
  const materialized = materializeExamTemplate(input.templateId);
  if (!materialized) return { subjects: input.subjects, groups: input.groups };

  const groupKeys = new Set(input.groups.map((group) => uniqueText(group.stableKey)));
  const subjectKeys = new Set(input.subjects.map((subject) => uniqueText(subject.stableKey)));
  const subjectNames = new Set(input.subjects.map((subject) => uniqueText(subject.name)));
  const groups = [...input.groups];
  const subjects = [...input.subjects];

  for (const group of materialized.groups) {
    if (groupKeys.has(uniqueText(group.stableKey))) continue;
    groupKeys.add(uniqueText(group.stableKey));
    groups.push({
      id: nextFirstUseDraftId("group", groups),
      stableKey: group.stableKey,
      name: group.name,
    });
  }
  for (const subject of materialized.subjects) {
    if (subjectKeys.has(uniqueText(subject.stableKey)) || subjectNames.has(uniqueText(subject.name))) continue;
    subjectKeys.add(uniqueText(subject.stableKey));
    subjectNames.add(uniqueText(subject.name));
    subjects.push({
      id: nextFirstUseDraftId("subject", subjects),
      stableKey: subject.stableKey,
      name: subject.name,
      color: subject.color,
      groupStableKey: subject.groupStableKey,
    });
  }
  return { subjects, groups };
}

export function validateFirstUseRows(input: {
  subjects: FirstUseSubjectDraft[];
  groups: FirstUseGroupDraft[];
  templateIds?: string[];
}): FirstUseRowsValidation {
  const configuredSubjects = input.subjects.filter((subject) => subject.name.trim() || subject.stableKey.trim());
  const configuredGroups = input.groups.filter((group) => group.name.trim() || group.stableKey.trim());
  const result = (issue: string | null): FirstUseRowsValidation => ({
    valid: issue === null,
    issue,
    configuredSubjectCount: configuredSubjects.length,
    configuredGroupCount: configuredGroups.length,
  });

  if (input.subjects.length > EXAM_WORKSPACE_LIMITS.maxInitialSubjects) {
    return result(`首次最多添加 ${EXAM_WORKSPACE_LIMITS.maxInitialSubjects} 个科目。`);
  }
  if (input.groups.length > EXAM_WORKSPACE_LIMITS.maxInitialGroups) {
    return result(`首次最多添加 ${EXAM_WORKSPACE_LIMITS.maxInitialGroups} 个分组。`);
  }
  if (configuredSubjects.some((subject) => !subject.name.trim() || !subject.stableKey.trim())) {
    return result("每个科目都需要名称和内部标识；不需要的空行可以删除。");
  }
  if (configuredGroups.some((group) => !group.name.trim() || !group.stableKey.trim())) {
    return result("每个分组都需要名称和内部标识；不需要的空行可以删除。");
  }
  for (const [index, subject] of configuredSubjects.entries()) {
    if (subject.name.trim().length > EXAM_WORKSPACE_LIMITS.subjectNameMaxLength) {
      return result(`第 ${index + 1} 个科目名称不能超过 ${EXAM_WORKSPACE_LIMITS.subjectNameMaxLength} 个字符。`);
    }
    if (subject.stableKey.trim().length > EXAM_WORKSPACE_LIMITS.subjectStableKeyMaxLength) {
      return result(`第 ${index + 1} 个科目内部标识不能超过 ${EXAM_WORKSPACE_LIMITS.subjectStableKeyMaxLength} 个字符。`);
    }
  }
  for (const [index, group] of configuredGroups.entries()) {
    if (group.name.trim().length > EXAM_WORKSPACE_LIMITS.groupNameMaxLength) {
      return result(`第 ${index + 1} 个分组名称不能超过 ${EXAM_WORKSPACE_LIMITS.groupNameMaxLength} 个字符。`);
    }
    if (group.stableKey.trim().length > EXAM_WORKSPACE_LIMITS.groupStableKeyMaxLength) {
      return result(`第 ${index + 1} 个分组内部标识不能超过 ${EXAM_WORKSPACE_LIMITS.groupStableKeyMaxLength} 个字符。`);
    }
  }
  if (hasDuplicate(configuredSubjects.map((subject) => subject.stableKey))) {
    return result("科目内部标识不能重复。请修改重复项后继续。");
  }
  if (hasDuplicate(configuredSubjects.map((subject) => subject.name))) {
    return result("科目名称不能重复。若是同一科目，请只保留一项。");
  }
  if (hasDuplicate(configuredGroups.map((group) => group.stableKey))) {
    return result("分组内部标识不能重复。请修改重复项后继续。");
  }
  if (hasDuplicate(configuredGroups.map((group) => group.name))) {
    return result("分组名称不能重复。请修改重复项后继续。");
  }
  const groupKeys = new Set(configuredGroups.map((group) => uniqueText(group.stableKey)));
  if (configuredSubjects.some((subject) => subject.groupStableKey && !groupKeys.has(uniqueText(subject.groupStableKey)))) {
    return result("有科目引用了不存在的分组。请重新选择分组后继续。");
  }
  if ((input.templateIds ?? []).some((templateId) => !getExamTemplate(templateId))) {
    return result("草稿中包含已经失效的模板，请取消后重新选择。");
  }
  return result(null);
}

export function buildFirstUseGroups(input: {
  groups?: FirstUseGroupDraft[];
  subjects?: FirstUseSubjectDraft[];
  templateIds?: string[];
}): FirstUseGroupInput[] {
  const rows: FirstUseGroupInput[] = [];
  const seen = new Set<string>();
  for (const group of input.groups ?? []) {
    const stableKey = group.stableKey.trim();
    const name = group.name.trim();
    if (!stableKey || !name || seen.has(uniqueText(stableKey))) continue;
    seen.add(uniqueText(stableKey));
    rows.push({ stableKey, name, sortOrder: rows.length * 10 + 10 });
  }
  for (const subject of input.subjects ?? []) {
    const stableKey = subject.groupStableKey?.trim();
    if (!stableKey || seen.has(uniqueText(stableKey))) continue;
    seen.add(uniqueText(stableKey));
    rows.push({ stableKey, name: stableKey, sortOrder: rows.length * 10 + 10 });
  }
  return rows;
}

export function getFirstUseTakeoverGroupImpact(input: {
  takeoverSubjects: FirstUseTakeoverSubject[];
  groups: FirstUseGroupDraft[];
  subjects: FirstUseSubjectDraft[];
}) {
  const configured = buildFirstUseGroups(input);
  const impacts = new Map<string, { stableKey: string; name: string; additional: boolean; subjectNames: string[] }>();
  for (const subject of input.takeoverSubjects) {
    const match = findExamTemplateSubjectByLegacyCode(subject.legacyCode);
    if (!match) continue;
    // 接管执行器按旧编码对应的精确 stableKey 查找分组；这里展示相同归属。
    const existing = configured.find((group) => group.stableKey === match.groupStableKey);
    const impact = impacts.get(match.groupStableKey) ?? {
      stableKey: match.groupStableKey,
      name: existing?.name ?? match.groupName,
      additional: !existing,
      subjectNames: [],
    };
    impact.subjectNames.push(subject.name ?? match.subject.name);
    impacts.set(match.groupStableKey, impact);
  }
  return [...impacts.values()];
}

export function buildFirstUseSubjectsFromDraft(input: {
  subjects: FirstUseSubjectDraft[];
  templateIds?: string[];
  takeoverSubjects: FirstUseTakeoverSubject[];
}): FirstUseSubjectInput[] {
  const reusedCodes = new Set(input.takeoverSubjects.map((subject) => subject.legacyCode));
  const reusedKeys = new Set(input.takeoverSubjects.map((subject) => uniqueText(subject.stableKey ?? "")));
  const reusedNames = new Set(input.takeoverSubjects.map((subject) => uniqueText(subject.name ?? "")));
  const rows: FirstUseSubjectInput[] = [];
  const seenKeys = new Set<string>();
  const seenNames = new Set<string>();
  const append = (subject: FirstUseSubjectInput, legacyCode?: string | null) => {
    const stableKey = subject.stableKey.trim();
    const name = subject.name.trim();
    const key = uniqueText(stableKey);
    const label = uniqueText(name);
    if (!stableKey || !name || seenKeys.has(key) || seenNames.has(label)) return;
    if (reusedKeys.has(key) || reusedNames.has(label) || (legacyCode && reusedCodes.has(legacyCode))) return;
    seenKeys.add(key);
    seenNames.add(label);
    rows.push({ ...subject, stableKey, name, sortOrder: rows.length * 10 + 10 });
  };

  for (const subject of input.subjects) {
    append({
      stableKey: subject.stableKey,
      name: subject.name,
      color: subject.color,
      sortOrder: rows.length * 10 + 10,
      groupStableKey: subject.groupStableKey,
    });
  }
  return rows;
}

export function workspaceSetupErrorMessage(code: string | undefined): string {
  if (code === "INVALID_REQUEST") return "设置字段格式无效，请核对名称、内部标识和日期；当前草稿已保留。";
  if (code === "ACTIVE_SESSION_BLOCKS_WORKSPACE_SWITCH") {
    return "请先结束当前学习活动，再确认新工作区。当前设置草稿已保留。";
  }
  if (code === "SUBJECT_STABLE_KEY_CONFLICT_WITH_TAKEOVER") {
    return "新科目与已有科目的内部标识重复。请返回修改，或选择沿用已有科目。";
  }
  if (code === "TAKEOVER_SUBJECT_NOT_ELIGIBLE") {
    return "旧数据状态已经变化，请刷新预览后重新确认。";
  }
  if (code === "SUBJECT_STABLE_KEY_DUPLICATE") return "新科目的内部标识重复，请返回修改。";
  if (code === "WORKSPACE_ACTIVE_SUBJECT_REQUIRED") return "至少添加一个科目、选择一个模板，或沿用一个已有科目。";
  if (code === "WORKSPACE_CREATE_IDEMPOTENCY_CONFLICT") return "这个内部标识已用于另一份设置，请刷新核对已保存的工作区；当前草稿仍保留。";
  if (code === "WORKSPACE_STABLE_KEY_ALREADY_EXISTS") return "这个内部标识的工作区已存在，请刷新核对；当前草稿仍保留。";
  if (code === "WORKSPACE_CREATE_SELECTION_CHANGED") return "设置已保存，但当前工作区已变化；请刷新核对，系统不会自动切回。";
  if (!code || code === "INTERNAL_ERROR") return "未能确认保存结果，草稿已保留；恢复网络后请使用原设置重试。";
  return code;
}
