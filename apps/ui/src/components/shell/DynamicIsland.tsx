import { Moon, Pause, Play, Search, Zap } from "lucide-react";
import type { BootstrapPayload } from "../../types/domain";
import { formatStopwatch } from "../../utils/format";

interface DynamicIslandProps {
  data: BootstrapPayload;
  elapsedSecs: number;
  swapped: boolean;
  onToggleSwap: () => void;
  onOpenPalette: () => void;
  onNavigate: (path: string) => void;
  onPauseResume: () => void;
}

interface IslandItem {
  id: string;
  icon: "timer" | "recovery" | "review" | "due";
  label: string;
  actionLabel: string;
  tone: string;
  onAction: () => void;
}

export function DynamicIsland({
  data,
  elapsedSecs,
  swapped,
  onToggleSwap,
  onOpenPalette,
  onNavigate,
  onPauseResume,
}: DynamicIslandProps) {
  const active = data.activeFocus;
  const activeSubj = active ? data.subjects.find((s) => s.id === active.subjectId) : null;

  const candidates: IslandItem[] = [];
  if (active) {
    candidates.push({
      id: "focus",
      icon: "timer",
      label: `${activeSubj?.name ?? "专注"} ${formatStopwatch(elapsedSecs)}`,
      actionLabel: active.status === "running" ? "暂停" : "继续",
      tone: "border-teal-400/40 bg-teal-400/15 text-teal-200",
      onAction: onPauseResume,
    });
  }
  if (data.workspace.recoveryStage > 0) {
    candidates.push({
      id: "recovery",
      icon: "recovery",
      label: `恢复第 ${data.workspace.recoveryStage} 阶`,
      actionLabel: "最小行动",
      tone: "border-amber-400/40 bg-amber-400/15 text-amber-200",
      onAction: () => onNavigate("/today"),
    });
  }
  if (!data.todayReview) {
    candidates.push({
      id: "evening",
      icon: "review",
      label: "晚间复盘待收口",
      actionLabel: "去收口 ↵",
      tone: "border-indigo-400/40 bg-indigo-500/15 text-indigo-200",
      onAction: () => onNavigate("/roadmap/reviews/daily"),
    });
  }
  if (data.dueCardIds.length > 0) {
    candidates.push({
      id: "due",
      icon: "due",
      label: `${data.dueCardIds.length} 张到期复习`,
      actionLabel: "立即刷卡",
      tone: "border-amber-400/35 bg-amber-500/10 text-amber-200",
      onAction: () => onNavigate("/knowledge/reviews"),
    });
  }

  const primary = candidates.length > 1 && swapped ? candidates[1] : (candidates[0] ?? null);
  const satellite = candidates.length > 1 ? (swapped ? candidates[0] : candidates[1]) : null;

  return (
    <div className="flex items-center gap-2 min-w-0 max-w-full">
      <div className="forge-glass flex h-9 items-center gap-1.5 rounded-full px-2 shadow-lg min-w-0">
        {primary ? (
          <button
            type="button"
            onClick={() => onNavigate(primary.id === "focus" ? "/focus" : primary.id === "evening" ? "/roadmap/reviews/daily" : primary.id === "due" ? "/knowledge/reviews" : "/today")}
            className={`flex h-6.5 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium cursor-pointer ${primary.tone}`}
          >
            {primary.icon === "recovery" ? <Zap className="size-3" /> : null}
            {primary.icon === "review" ? <Moon className="size-3" /> : null}
            {primary.icon === "timer" ? (
              <span className={`size-1.5 rounded-full ${active?.status === "running" ? "bg-teal-300 animate-pulse" : "bg-amber-300"}`} />
            ) : null}
            <span className="font-mono-num truncate max-w-[88px] sm:max-w-[130px]">{primary.label}</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden sm:flex h-6.5 items-center gap-1.5 rounded-full px-2.5 text-xs text-zinc-400 hover:text-zinc-100 cursor-pointer min-w-[130px]"
        >
          <Search className="size-3.5 text-zinc-500" />
          <span className="truncate">搜索或输入命令…</span>
          <kbd className="ml-auto rounded bg-white/10 px-1 text-[10px] text-zinc-400">⌘K</kbd>
        </button>

        {primary ? (
          <button
            type="button"
            onClick={primary.onAction}
            className="hidden md:inline-flex h-6.5 shrink-0 items-center gap-1 rounded-full bg-white/[0.06] px-2.5 text-[11px] text-zinc-200 hover:bg-white/15 cursor-pointer"
          >
            {primary.icon === "timer" ? (
              active?.status === "running" ? <Pause className="size-3" /> : <Play className="size-3" />
            ) : null}
            {primary.actionLabel}
          </button>
        ) : null}
      </div>

      {/* Satellite Bubble：点击与灵动岛主焦点对调 */}
      {satellite ? (
        <button
          type="button"
          onClick={onToggleSwap}
          title={`次要提醒：${satellite.label}（点击切换至灵动岛主焦点）`}
          className={`flex size-8 shrink-0 items-center justify-center rounded-full border transition-transform hover:scale-105 cursor-pointer ${satellite.tone}`}
        >
          {satellite.icon === "review" ? (
            <Moon className="size-3.5" />
          ) : satellite.icon === "recovery" ? (
            <Zap className="size-3.5" />
          ) : (
            <span className="font-mono-num text-[10px] font-bold">{data.dueCardIds.length}</span>
          )}
        </button>
      ) : null}
    </div>
  );
}
