import type { WorkbenchId } from "../types/domain";

export interface SubRouteDef {
  path: string;
  label: string;
}

export interface WorkbenchDef {
  id: WorkbenchId;
  path: string;
  label: string;
  short: string;
  children: SubRouteDef[];
}

export const WORKBENCHES: WorkbenchDef[] = [
  { id: "focus", path: "/focus", label: "开始学习", short: "专注", children: [] },
  { id: "today", path: "/today", label: "今日", short: "今日", children: [] },
  {
    id: "knowledge",
    path: "/knowledge",
    label: "知识",
    short: "知识",
    children: [
      { path: "/knowledge", label: "概览" },
      { path: "/knowledge/points", label: "知识点" },
      { path: "/knowledge/syllabi", label: "考纲" },
      { path: "/knowledge/imports", label: "学习树导入" },
      { path: "/knowledge/resources", label: "学习资料" },
      { path: "/knowledge/cards", label: "知识卡片" },
      { path: "/knowledge/mistakes", label: "错题" },
      { path: "/knowledge/reviews", label: "复习" },
      { path: "/knowledge/canvas", label: "关联图谱" },
    ],
  },
  {
    id: "test",
    path: "/test",
    label: "检验",
    short: "检验",
    children: [
      { path: "/test", label: "检验总览" },
      { path: "/test/retests", label: "专项复测" },
      { path: "/test/simulations", label: "模拟考试" },
    ],
  },
  {
    id: "roadmap",
    path: "/roadmap",
    label: "路线",
    short: "路线",
    children: [
      { path: "/roadmap", label: "路线总览" },
      { path: "/roadmap/allocation", label: "投入安排" },
      { path: "/roadmap/stages", label: "阶段与趋势" },
      { path: "/roadmap/reviews", label: "周期复盘" },
      { path: "/roadmap/reviews/daily", label: "晚间复盘" },
    ],
  },
  {
    id: "settings",
    path: "/settings",
    label: "设置",
    short: "设置",
    children: [
      { path: "/settings", label: "设置总览" },
      { path: "/settings/exams", label: "考试与科目" },
      { path: "/settings/profile", label: "个人与恢复" },
      { path: "/settings/learning", label: "学习与提醒" },
      { path: "/settings/ai", label: "AI 与隐私" },
      { path: "/settings/data", label: "数据与同步" },
      { path: "/settings/system", label: "系统与更新" },
    ],
  },
];

export const PRIMARY_WORKBENCHES = WORKBENCHES.filter((w) => w.id !== "settings");
export const SETTINGS_WORKBENCH = WORKBENCHES.find((w) => w.id === "settings")!;

export function resolveWorkbench(routePath: string): WorkbenchDef {
  const clean = normalizeRoutePath(routePath);
  for (const wb of WORKBENCHES) {
    if (clean === wb.path || clean.startsWith(`${wb.path}/`)) {
      return wb;
    }
  }
  return WORKBENCHES[1]; // default: /today
}

export function normalizeRoutePath(raw: string): string {
  const stripped = raw.replace(/^#/, "").split("?")[0].trim();
  if (!stripped || stripped === "/") return "/today";
  return stripped.startsWith("/") ? stripped : `/${stripped}`;
}

export function getBreadcrumbTrail(routePath: string): Array<{ path: string; label: string }> {
  const clean = normalizeRoutePath(routePath);
  const wb = resolveWorkbench(clean);
  const trail = [{ path: wb.path, label: wb.label }];
  if (clean === "/knowledge/mistakes/practice") {
    trail.push({ path: "/knowledge/mistakes", label: "错题" });
    trail.push({ path: clean, label: "错题专项练习" });
    return trail;
  }
  const child = wb.children.find((c) => c.path === clean);
  if (child && child.path !== wb.path) {
    trail.push(child);
  }
  return trail;
}

export function getRouteLabel(routePath: string): string {
  const trail = getBreadcrumbTrail(routePath);
  return trail[trail.length - 1]?.label ?? "今日";
}
