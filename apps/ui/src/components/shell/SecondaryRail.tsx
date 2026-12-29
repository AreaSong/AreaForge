import { PanelRightClose, PanelRightOpen } from "lucide-react";
import type { WorkbenchDef } from "../../navigation/routes";

interface SecondaryRailProps {
  workbench: WorkbenchDef;
  route: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate: (path: string) => void;
}

export function SecondaryRailDesktop({
  workbench,
  route,
  collapsed,
  onToggleCollapse,
  onNavigate,
}: SecondaryRailProps) {
  if (workbench.children.length === 0) return null;

  return (
    <aside
      aria-label={`${workbench.label}二级导航`}
      className={`hidden xl:flex shrink-0 flex-col border-r border-white/[0.07] bg-[var(--af-surface-subtle)] py-4 transition-[width] duration-200 ${
        collapsed ? "w-[50px] px-1.5" : "w-[184px] px-3"
      }`}
    >
      <div className={`mb-4 flex items-center ${collapsed ? "justify-center" : "justify-between px-1"}`}>
        {!collapsed ? (
          <span className="border-l-2 border-teal-300/50 pl-2 text-xs font-medium text-zinc-400">
            {workbench.label}内容
          </span>
        ) : null}
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? "展开二级导航" : "收起二级导航"}
          className="flex size-7 items-center justify-center rounded-md text-zinc-500 hover:bg-white/10 hover:text-zinc-200 cursor-pointer"
        >
          {collapsed ? <PanelRightClose className="size-3.5" /> : <PanelRightOpen className="size-3.5" />}
        </button>
      </div>

      <nav className="flex flex-col gap-1">
        {workbench.children.map((child) => {
          const active = route === child.path;
          return (
            <button
              key={child.path}
              type="button"
              onClick={() => onNavigate(child.path)}
              title={child.label}
              className={`rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer truncate ${
                active
                  ? "bg-teal-400/15 text-teal-200 border border-teal-400/25 font-medium"
                  : "border border-transparent text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
              }`}
            >
              {collapsed ? child.label.slice(0, 1) : child.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

export function SecondaryStripCompact({
  workbench,
  route,
  onNavigate,
}: {
  workbench: WorkbenchDef;
  route: string;
  onNavigate: (path: string) => void;
}) {
  if (workbench.children.length === 0) return null;
  return (
    <div className="xl:hidden flex items-center gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-[var(--af-surface-panel)]/70 px-3 py-2">
      {workbench.children.map((child) => {
        const active = route === child.path;
        return (
          <button
            key={child.path}
            type="button"
            onClick={() => onNavigate(child.path)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs transition-colors cursor-pointer ${
              active
                ? "bg-teal-400/20 text-teal-200 border border-teal-400/35 font-medium"
                : "border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {child.label}
          </button>
        );
      })}
    </div>
  );
}
