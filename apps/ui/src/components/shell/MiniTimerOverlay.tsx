import { Maximize2, Pause, Play, Square } from "lucide-react";
import type { FocusSession, Subject } from "../../types/domain";
import { formatStopwatch } from "../../utils/format";

interface MiniTimerOverlayProps {
  activeFocus: FocusSession | null;
  elapsedSecs: number;
  subjects: Subject[];
  onExpand: () => void;
  onStartDefault: () => void;
  onPauseResume: () => void;
  onGoComplete: () => void;
}

export function MiniTimerOverlay({
  activeFocus,
  elapsedSecs,
  subjects,
  onExpand,
  onStartDefault,
  onPauseResume,
  onGoComplete,
}: MiniTimerOverlayProps) {
  const subj = activeFocus ? subjects.find((s) => s.id === activeFocus.subjectId) : subjects[0];

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#070b0e] p-4 text-zinc-100 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: subj?.color ?? "#2dd4bf" }}
          />
          <span className="truncate text-xs font-medium text-zinc-300">
            {subj?.name ?? "AreaForge 专注"}
          </span>
        </div>
        <button
          type="button"
          onClick={onExpand}
          title="恢复完整工作台"
          className="flex size-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-zinc-300 hover:text-white cursor-pointer"
        >
          <Maximize2 className="size-3.5" />
        </button>
      </div>

      <div className="my-2 text-center">
        <div className="font-mono-num text-4xl font-bold tracking-tight text-white">
          {formatStopwatch(elapsedSecs)}
        </div>
        <p className="mt-1 text-[11px] text-teal-300/80">
          {activeFocus
            ? activeFocus.status === "running"
              ? `专注进行中 · 目标 ${activeFocus.goalMinutes} 分钟`
              : "已暂停"
            : "点击下方开始 45 分钟专注"}
        </p>
      </div>

      <div className="flex items-center justify-center gap-2">
        {activeFocus ? (
          <>
            <button
              type="button"
              onClick={onPauseResume}
              className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-400 text-xs font-semibold text-[#041417] hover:bg-teal-300 cursor-pointer"
            >
              {activeFocus.status === "running" ? (
                <>
                  <Pause className="size-3.5" /> 暂停
                </>
              ) : (
                <>
                  <Play className="size-3.5" /> 继续
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onGoComplete}
              className="flex h-8 items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/[0.05] px-3 text-xs text-zinc-200 hover:bg-white/10 cursor-pointer"
            >
              <Square className="size-3" /> 收口
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onStartDefault}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-xl bg-teal-400 text-xs font-semibold text-[#041417] hover:bg-teal-300 cursor-pointer"
          >
            <Play className="size-3.5" /> 立即开表
          </button>
        )}
      </div>
    </div>
  );
}
