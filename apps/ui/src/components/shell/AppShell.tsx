import {
  BookOpen,
  CalendarCheck2,
  ChevronRight,
  FileCheck2,
  GitBranch,
  Route,
  Settings,
  Timer,
} from "lucide-react";
import type { ReactNode } from "react";
import { getBreadcrumbTrail, PRIMARY_WORKBENCHES, resolveWorkbench } from "../../navigation/routes";
import type { OverlayWindowId } from "../../state/use-forge-store";
import type { LocalUiPrefs } from "../../state/use-ui-prefs";
import type { BootstrapPayload, DeviceTier, WorkbenchId } from "../../types/domain";
import { CockpitTopBar } from "./CockpitTopBar";
import { IdeStatusBar } from "./IdeStatusBar";
import { PrimarySidebar } from "./PrimarySidebar";
import { SecondaryRailDesktop, SecondaryStripCompact } from "./SecondaryRail";

const MOBILE_ICONS: Record<WorkbenchId, typeof Timer> = {
  focus: Timer,
  today: CalendarCheck2,
  knowledge: BookOpen,
  test: FileCheck2,
  roadmap: Route,
  settings: Settings,
};

interface AppShellProps {
  data: BootstrapPayload;
  route: string;
  previousRoute: { path: string; label: string } | null;
  tier: DeviceTier;
  prefs: LocalUiPrefs;
  elapsedSecs: number;
  syncing: boolean;
  toast: string | null;
  islandSwapped: boolean;
  minimizedWindows: OverlayWindowId[];
  onNavigate: (path: string) => void;
  onToggleSidebar: () => void;
  onToggleSecondary: () => void;
  onToggleSwap: () => void;
  onToggleStatusLight: () => void;
  onOpenPalette: () => void;
  onOpenOverlay: (id: OverlayWindowId) => void;
  onRestoreWindow: (id: OverlayWindowId) => void;
  onCloseWindow: (id: OverlayWindowId) => void;
  onToggleMini: () => void;
  onPauseResume: () => void;
  onSync: () => void;
  onLockSession: () => void;
  children: ReactNode;
}

export function AppShell(props: AppShellProps) {
  const { data, route, tier, prefs, onNavigate } = props;
  const activeWb = resolveWorkbench(route);
  const trail = getBreadcrumbTrail(route);
  const pendingConfirmations = data.planDrafts.filter((d) => d.status === "pending").length;

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden bg-[var(--af-canvas)] text-zinc-100 flex flex-col">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <PrimarySidebar
          route={route}
          collapsed={tier === "tablet" || prefs.sidebarCollapsed}
          workspaceName={data.workspace.name}
          dueCount={data.dueCardIds.length}
          nodeId={data.settings.nodeId}
          onToggleCollapse={props.onToggleSidebar}
          onNavigate={onNavigate}
          onLockSession={props.onLockSession}
        />

        <SecondaryRailDesktop
          workbench={activeWb}
          route={route}
          collapsed={prefs.secondaryCollapsed}
          onToggleCollapse={props.onToggleSecondary}
          onNavigate={onNavigate}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <CockpitTopBar
            data={data}
            tier={tier}
            elapsedSecs={props.elapsedSecs}
            islandSwapped={props.islandSwapped}
            pendingConfirmations={pendingConfirmations}
            onToggleSwap={props.onToggleSwap}
            onToggleStatusLight={props.onToggleStatusLight}
            onOpenPalette={props.onOpenPalette}
            onOpenOverlay={props.onOpenOverlay}
            onToggleMini={props.onToggleMini}
            onNavigate={onNavigate}
            onPauseResume={props.onPauseResume}
          />

          {/* Breadcrumb & Contextual Quick Strip (hidden on /focus & /today per full-stage layout) */}
          {route !== "/focus" && route !== "/today" ? (
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[var(--af-surface-panel)]/45 px-3 sm:px-5 py-1.5 text-xs">
              <div className="flex items-center gap-1 min-w-0 text-zinc-400">
                {trail.map((step, i) => (
                  <span key={step.path} className="flex items-center gap-1 min-w-0">
                    {i > 0 ? <ChevronRight className="size-3 text-zinc-600 shrink-0" /> : null}
                    <button
                      type="button"
                      onClick={() => onNavigate(step.path)}
                      className={`truncate cursor-pointer ${i === trail.length - 1 ? "text-zinc-100 font-medium" : "hover:text-zinc-200"}`}
                    >
                      {step.label}
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeWb.id === "knowledge" && route !== "/knowledge/canvas" ? (
                  <button
                    type="button"
                    onClick={() => onNavigate("/knowledge/canvas")}
                    className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] text-teal-200 hover:bg-teal-400/15 cursor-pointer"
                  >
                    <GitBranch className="size-3" /> 关联图谱
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => onNavigate("/today")}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] text-zinc-300 hover:text-white cursor-pointer"
                >
                  今日行动
                </button>
              </div>
            </div>
          ) : null}

          <SecondaryStripCompact workbench={activeWb} route={route} onNavigate={onNavigate} />

          <main
            className={`mx-auto w-full flex-1 md:overflow-y-auto p-3 sm:p-5 ${
              route === "/focus" ? "max-w-[1440px] flex flex-col" : "max-w-[1320px]"
            } ${tier === "mobile" ? "pb-24" : "pb-5"}`}
          >
            {props.children}
          </main>

          <IdeStatusBar
            deviceLabel={prefs.deviceLabel}
            nodeId={data.settings.nodeId}
            previousRoute={props.previousRoute}
            minimizedWindows={props.minimizedWindows}
            pendingConfirmations={pendingConfirmations}
            syncing={props.syncing}
            onNavigate={onNavigate}
            onRestoreWindow={props.onRestoreWindow}
            onCloseWindow={props.onCloseWindow}
            onSync={props.onSync}
          />
        </div>
      </div>

      {/* Mobile (<768px) Single-Hand Bottom Navigation */}
      {tier === "mobile" ? (
        <nav className="safe-bottom forge-glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-white/10 px-1 pt-1.5 pb-1.5">
          {[...PRIMARY_WORKBENCHES, { id: "settings" as const, path: "/settings", short: "设置" }].map((item) => {
            const Icon = MOBILE_ICONS[item.id];
            const active = activeWb.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.path)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] cursor-pointer ${
                  active ? "text-teal-300 font-medium" : "text-zinc-400"
                }`}
              >
                <Icon className="size-4" />
                <span>{item.short}</span>
                {item.id === "knowledge" && data.dueCardIds.length > 0 ? (
                  <span className="absolute right-2 top-0.5 size-1.5 rounded-full bg-amber-400" />
                ) : null}
              </button>
            );
          })}
        </nav>
      ) : null}

      {props.toast ? (
        <div className="fixed bottom-20 md:bottom-11 right-4 z-50 rounded-xl border border-teal-400/35 bg-[#0d1d21]/95 px-4 py-2.5 text-xs font-medium text-teal-100 shadow-2xl">
          {props.toast}
        </div>
      ) : null}
    </div>
  );
}
