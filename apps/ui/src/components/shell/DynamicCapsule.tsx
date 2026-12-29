import { Cloud, Pause, Play, Search, Square, Timer } from "lucide-react";
import type { FocusSession, NavTab, Subject } from "../../types/domain";
import { formatStopwatch } from "../../utils/format";

interface DynamicCapsuleProps {
  activeFocus: FocusSession | null;
  elapsedSecs: number;
  subjects: Subject[];
  currentTab: NavTab;
  syncing: boolean;
  onOpenPalette: () => void;
  onJumpFocus: () => void;
  onPauseResume: () => void;
  onSync: () => void;
}

export function DynamicCapsule({
  activeFocus,
  elapsedSecs,
  subjects,
  currentTab,
  syncing,
  onOpenPalette,
  onJumpFocus,
  onPauseResume,
  onSync,
}: DynamicCapsuleProps) {
  const showLivePill = activeFocus && currentTab !== "focus";
  const subj = activeFocus ? subjects.find((s) => s.id === activeFocus.subjectId) : null;

  return (
    <div className="flex items-center gap-2">
      {showLivePill ? (
        <div className="forge-glass flex items-center gap-2 rounded-full pl-3 pr-1.5 py-1 shadow-[0_0_24px_rgba(45,212,191,0.18)] border-teal-400/30">
          <button
            type="button"
            onClick={onJumpFocus}
            className="flex items-center gap-2 text-xs font-medium text-teal-200 cursor-pointer"
          >
            <span
              className={`size-2 rounded-full ${
                activeFocus.status === "running"
                  ? "bg-teal-400 animate-pulse"
                  : "bg-amber-400"
              }`}
            />
            <Timer className="size-3.5 text-teal-300" />
            <span className="max-w-[90px] truncate">{subj?.name ?? "专注中"}</span>
            <span className="font-mono-num text-sm font-semibold text-white">
              {formatStopwatch(elapsedSecs)}
            </span>
          </button>
          <button
            type="button"
            onClick={onPauseResume}
            title={activeFocus.status === "running" ? "暂停" : "继续"}
            className="flex size-6 items-center justify-center rounded-full bg-white/10 text-zinc-100 hover:bg-teal-400/25 cursor-pointer"
          >
            {activeFocus.status === "running" ? (
              <Pause className="size-3" />
            ) : (
              <Play className="size-3" />
            )}
          </button>
          <button
            type="button"
            onClick={onJumpFocus}
            title="去收口"
            className="flex size-6 items-center justify-center rounded-full bg-white/10 text-zinc-100 hover:bg-rose-400/25 cursor-pointer"
          >
            <Square className="size-2.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onOpenPalette}
          className="forge-glass flex h-8 items-center gap-2 rounded-full px-3.5 text-xs text-zinc-300 hover:border-teal-400/40 hover:text-white transition-colors cursor-pointer"
        >
          <Search className="size-3.5 text-teal-300" />
          <span className="hidden sm:inline">快速跳转或启动专注...</span>
          <span className="sm:hidden">命令面板</span>
          <kbd className="hidden md:inline-block rounded bg-white/10 px-1.5 py-0.5 font-mono-num text-[10px] text-zinc-400">
            ⌘K
          </kbd>
        </button>
      )}

      <button
        type="button"
        onClick={onSync}
        disabled={syncing}
        title="多端增量同步"
        className="flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 text-xs text-zinc-300 hover:border-teal-400/40 hover:text-teal-200 cursor-pointer disabled:opacity-50"
      >
        <Cloud className={`size-3.5 ${syncing ? "animate-pulse text-teal-300" : "text-teal-400"}`} />
        <span className="hidden lg:inline">{syncing ? "同步中" : "同步"}</span>
      </button>
    </div>
  );
}
