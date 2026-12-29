import {
  BookOpen,
  CalendarCheck2,
  FileCheck2,
  LockKeyhole,
  PanelLeftClose,
  PanelLeftOpen,
  Route,
  Settings,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { isTauriRuntime } from "../../bridge/transport";
import { PRIMARY_WORKBENCHES, SETTINGS_WORKBENCH, resolveWorkbench } from "../../navigation/routes";
import type { WorkbenchId } from "../../types/domain";

const ICONS: Record<WorkbenchId, LucideIcon> = {
  focus: Timer,
  today: CalendarCheck2,
  knowledge: BookOpen,
  test: FileCheck2,
  roadmap: Route,
  settings: Settings,
};

interface PrimarySidebarProps {
  route: string;
  collapsed: boolean;
  workspaceName: string;
  dueCount: number;
  nodeId: string;
  onToggleCollapse: () => void;
  onNavigate: (path: string) => void;
  onLockSession: () => void;
}

export function PrimarySidebar({
  route,
  collapsed,
  workspaceName,
  dueCount,
  nodeId,
  onToggleCollapse,
  onNavigate,
  onLockSession,
}: PrimarySidebarProps) {
  const activeWb = resolveWorkbench(route);

  return (
    <aside
      aria-label="一级导航"
      className={`hidden md:flex shrink-0 flex-col border-r border-white/10 bg-[var(--af-surface-panel)] py-4 transition-[width] duration-200 ${
        collapsed ? "w-[60px] px-2" : "w-[184px] px-3"
      }`}
    >
      <div className={`mb-5 flex items-center ${collapsed ? "justify-center" : "justify-between gap-2 px-1"}`}>
        <button
          type="button"
          onClick={() => onNavigate("/today")}
          className="flex min-w-0 items-center gap-2 text-teal-300 cursor-pointer"
        >
          <img src="/brand/areaforge-logo-symbol.svg" alt="AreaForge" className="size-6 shrink-0" />
          {!collapsed ? <span className="truncate text-sm font-semibold tracking-tight">AreaForge</span> : null}
        </button>
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? "展开一级导航" : "收起一级导航"}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
      </div>

      <nav className="flex flex-col gap-1">
        {PRIMARY_WORKBENCHES.map((wb) => {
          const Icon = ICONS[wb.id];
          const active = activeWb.id === wb.id;
          return (
            <button
              key={wb.id}
              type="button"
              onClick={() => onNavigate(wb.path)}
              title={collapsed ? wb.label : undefined}
              className={`group flex min-w-0 items-center rounded-md border-l-2 py-2 text-sm transition-all cursor-pointer ${
                collapsed ? "justify-center px-2" : "justify-between px-3"
              } ${
                active
                  ? "border-teal-300 bg-gradient-to-r from-teal-400/[0.11] to-transparent text-white font-medium shadow-[-2px_0_12px_rgba(45,212,191,0.25)]"
                  : "border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="size-4 shrink-0" />
                {!collapsed ? <span className="truncate">{wb.label}</span> : null}
              </span>
              {!collapsed && wb.id === "knowledge" && dueCount > 0 ? (
                <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 font-mono-num text-[10px] text-amber-200">
                  {dueCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto space-y-2 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={() => onNavigate(SETTINGS_WORKBENCH.path)}
          title={collapsed ? "设置" : undefined}
          className={`flex w-full items-center rounded-md border-l-2 py-2 text-sm transition-all cursor-pointer ${
            collapsed ? "justify-center px-2" : "gap-2.5 px-3"
          } ${
            activeWb.id === "settings"
              ? "border-teal-300 bg-gradient-to-r from-teal-400/[0.11] to-transparent text-white font-medium shadow-[-2px_0_12px_rgba(45,212,191,0.25)]"
              : "border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
          }`}
        >
          <Settings className="size-4 shrink-0" />
          {!collapsed ? <span>设置</span> : null}
        </button>

        {!isTauriRuntime() ? (
          <button
            type="button"
            onClick={onLockSession}
            title={collapsed ? "锁定并退出 Web 会话" : undefined}
            className={`flex w-full items-center rounded-md py-1.5 text-xs text-zinc-400 hover:bg-rose-500/10 hover:text-rose-200 transition-colors cursor-pointer ${
              collapsed ? "justify-center px-2" : "gap-2.5 px-3"
            }`}
          >
            <LockKeyhole className="size-3.5 shrink-0" />
            {!collapsed ? <span>锁定退出</span> : null}
          </button>
        ) : null}

        {!collapsed ? (
          <div className="px-2 space-y-0.5 text-[11px] text-zinc-500">
            <button
              type="button"
              onClick={() => onNavigate("/settings/exams")}
              title="点击切换工作区"
              className="truncate text-zinc-400 hover:text-teal-300 cursor-pointer block w-full text-left"
            >
              {workspaceName}
            </button>
            <div className="font-mono-num truncate opacity-75">节点 {nodeId}</div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
