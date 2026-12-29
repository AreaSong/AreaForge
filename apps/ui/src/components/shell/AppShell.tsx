import {
  BookOpen,
  Compass,
  LineChart,
  Minimize2,
  Settings,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { BootstrapPayload, DeviceTier, NavTab } from "../../types/domain";
import { daysUntilDate } from "../../utils/format";
import { DynamicCapsule } from "./DynamicCapsule";

const NAV_ITEMS: Array<{ id: NavTab; label: string; short: string; icon: LucideIcon }> = [
  { id: "today", label: "今日行动", short: "今日", icon: Compass },
  { id: "focus", label: "专注秒表", short: "专注", icon: Timer },
  { id: "vault", label: "考纲与错题", short: "知识", icon: BookOpen },
  { id: "insights", label: "模考洞察", short: "洞察", icon: LineChart },
  { id: "settings", label: "多端设置", short: "设置", icon: Settings },
];

interface AppShellProps {
  data: BootstrapPayload;
  tab: NavTab;
  tier: DeviceTier;
  elapsedSecs: number;
  syncing: boolean;
  toast: string | null;
  onSelectTab: (tab: NavTab) => void;
  onOpenPalette: () => void;
  onToggleMini: () => void;
  onPauseResume: () => void;
  onSync: () => void;
  children: ReactNode;
}

export function AppShell({
  data,
  tab,
  tier,
  elapsedSecs,
  syncing,
  toast,
  onSelectTab,
  onOpenPalette,
  onToggleMini,
  onPauseResume,
  onSync,
  children,
}: AppShellProps) {
  const daysLeft = daysUntilDate(data.workspace.targetExamDate);
  const dueCount = data.dueCardIds.length;

  return (
    <div className="min-h-screen bg-[#070b0e] text-zinc-100 flex flex-col md:flex-row">
      {/* Desktop (>=1024px) & iPad Tablet (768~1023px) Side Navigation */}
      {tier !== "mobile" ? (
        <aside
          className={`shrink-0 border-r border-white/[0.07] bg-[#090f12] flex flex-col justify-between py-4 ${
            tier === "desktop" ? "w-52 px-3" : "w-18 px-2 items-center"
          }`}
        >
          <div className="space-y-5 w-full">
            <div className={`flex items-center gap-2.5 ${tier === "desktop" ? "px-2" : "justify-center"}`}>
              <img
                src="/brand/areaforge-logo-symbol.svg"
                alt="AreaForge"
                className="size-7 shrink-0"
              />
              {tier === "desktop" ? (
                <div className="min-w-0">
                  <div className="text-sm font-bold tracking-tight text-white">AreaForge</div>
                  <div className="truncate text-[11px] text-zinc-400">{data.workspace.name}</div>
                </div>
              ) : null}
            </div>

            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    title={item.label}
                    className={`flex w-full items-center rounded-xl py-2.5 text-sm transition-colors cursor-pointer ${
                      tier === "desktop" ? "justify-between px-3" : "justify-center px-0"
                    } ${
                      active
                        ? "bg-teal-400/15 text-teal-200 border border-teal-400/25 font-medium"
                        : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100 border border-transparent"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="size-4 shrink-0" />
                      {tier === "desktop" ? <span>{item.label}</span> : null}
                    </span>
                    {tier === "desktop" && item.id === "vault" && dueCount > 0 ? (
                      <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 font-mono-num text-[10px] text-amber-200">
                        {dueCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          {tier === "desktop" ? (
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between text-zinc-400">
                <span>目标倒计时</span>
                <span className="font-mono-num font-semibold text-teal-300">
                  {daysLeft !== null ? `${daysLeft} 天` : "未设置"}
                </span>
              </div>
              <div className="flex items-center justify-between text-zinc-400">
                <span>今日专注</span>
                <span className="font-mono-num text-zinc-100">
                  {data.todayFocusMinutes} / {data.workspace.dailyGoalMinutes}m
                </span>
              </div>
            </div>
          ) : null}
        </aside>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="safe-top sticky top-0 z-30 flex h-13 items-center justify-between gap-2 border-b border-white/[0.07] bg-[#070b0e]/85 px-3 sm:px-5 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            {tier === "mobile" ? (
              <img src="/brand/areaforge-logo-symbol.svg" alt="AreaForge" className="size-6 shrink-0" />
            ) : null}
            <h1 className="truncate text-sm font-semibold text-zinc-100">
              {NAV_ITEMS.find((i) => i.id === tab)?.label}
            </h1>
          </div>

          <DynamicCapsule
            activeFocus={data.activeFocus}
            elapsedSecs={elapsedSecs}
            subjects={data.subjects}
            currentTab={tab}
            syncing={syncing}
            onOpenPalette={onOpenPalette}
            onJumpFocus={() => onSelectTab("focus")}
            onPauseResume={onPauseResume}
            onSync={onSync}
          />

          {tier !== "mobile" ? (
            <button
              type="button"
              onClick={onToggleMini}
              title="切换置顶迷你秒表小窗"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 text-xs text-zinc-300 hover:border-teal-400/35 hover:text-white cursor-pointer"
            >
              <Minimize2 className="size-3.5 text-teal-300" />
              <span className="hidden lg:inline">迷你秒表</span>
            </button>
          ) : null}
        </header>

        <main className={`mx-auto w-full max-w-6xl flex-1 p-3 sm:p-5 ${tier === "mobile" ? "pb-24" : ""}`}>
          {children}
        </main>
      </div>

      {/* Mobile (<768px) Single-Hand Bottom 5-Tab Bar */}
      {tier === "mobile" ? (
        <nav className="safe-bottom forge-glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 px-1 pt-1.5 pb-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] cursor-pointer ${
                  active ? "text-teal-300 font-medium" : "text-zinc-400"
                }`}
              >
                <Icon className="size-4.5" />
                <span>{item.short}</span>
                {item.id === "vault" && dueCount > 0 ? (
                  <span className="absolute right-2.5 top-1 size-2 rounded-full bg-amber-400" />
                ) : null}
              </button>
            );
          })}
        </nav>
      ) : null}

      {toast ? (
        <div className="fixed bottom-20 md:bottom-5 right-4 z-50 rounded-xl border border-teal-400/30 bg-[#0d1d21]/95 px-4 py-2.5 text-xs font-medium text-teal-100 shadow-2xl">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
