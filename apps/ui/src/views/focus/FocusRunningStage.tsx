import { Maximize2, Minimize2, Pause, Play, Square, StickyNote, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card } from "../../components/common/Primitives";
import type { FocusSession } from "../../types/domain";
import { formatStopwatch } from "../../utils/format";

interface FocusRunningStageProps {
  active: FocusSession;
  subjectName: string;
  accentColor: string;
  taskTitle: string | null;
  elapsedSecs: number;
  onPause: () => Promise<void>;
  onResume: () => Promise<void>;
  onCancel: () => Promise<void>;
  onEnterCloseout: (scratchpadNotes: string[]) => void;
}

export function FocusRunningStage({
  active,
  subjectName,
  accentColor,
  taskTitle,
  elapsedSecs,
  onPause,
  onResume,
  onCancel,
  onEnterCloseout,
}: FocusRunningStageProps) {
  const [zenMode, setZenMode] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wasRunningRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const toggleZen = useCallback(() => {
    setZenMode((prev) => {
      const next = !prev;
      if (next && !document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => undefined);
      } else if (!next && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => undefined);
      }
      return next;
    });
  }, []);

  const requestEnd = useCallback(async () => {
    if (busy) return;
    if (active.status === "running") {
      wasRunningRef.current = true;
      setBusy(true);
      try {
        await onPause();
      } finally {
        setBusy(false);
      }
    } else {
      wasRunningRef.current = false;
    }
    setConfirmEndOpen(true);
  }, [active.status, busy, onPause]);

  const cancelEnd = useCallback(async () => {
    setConfirmEndOpen(false);
    if (wasRunningRef.current) {
      wasRunningRef.current = false;
      await onResume();
    }
  }, [onResume]);

  const confirmEnd = useCallback(() => {
    setConfirmEndOpen(false);
    wasRunningRef.current = false;
    if (zenMode && document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => undefined);
    }
    setZenMode(false);
    onEnterCloseout(notes);
  }, [notes, onEnterCloseout, zenMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA";
      if (confirmEndOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          void cancelEnd();
        } else if (e.key === "Enter") {
          e.preventDefault();
          confirmEnd();
        }
        return;
      }
      if (inInput) {
        if (e.key === "Escape") setScratchOpen(false);
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (!busy) void (active.status === "running" ? onPause() : onResume());
      } else if (e.key === "Enter") {
        e.preventDefault();
        void requestEnd();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleZen();
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setScratchOpen(true);
        window.setTimeout(() => inputRef.current?.focus(), 40);
      } else if (e.key === "Escape") {
        if (zenMode) toggleZen();
        if (scratchOpen) setScratchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active.status, busy, cancelEnd, confirmEnd, confirmEndOpen, onPause, onResume, requestEnd, scratchOpen, toggleZen, zenMode]);

  const currentSec = elapsedSecs % 60;
  const secondAngle = currentSec * 6;
  const running = active.status === "running";
  const timerLabel =
    active.mode === "flow" ? "正向心流 · 无上限" : `目标 ${active.goalMinutes} 分钟`;

  function addScratchNote() {
    if (!noteInput.trim()) return;
    setNotes((prev) => [noteInput.trim(), ...prev]);
    setNoteInput("");
  }

  return (
    <div
      className={`relative flex flex-1 flex-col items-center justify-center rounded-2xl border border-white/10 bg-[var(--af-surface-panel)]/75 px-4 py-8 text-center select-none ${
        zenMode ? "fixed inset-0 z-50 rounded-none border-0 bg-[#070b0d]" : "min-h-[34rem]"
      }`}
    >
      {/* Top-Right Zen & Scratchpad Controls */}
      <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setScratchOpen((v) => !v);
            window.setTimeout(() => inputRef.current?.focus(), 40);
          }}
          title="记一条闪念便签（快捷键 N），收口时自动带入"
          className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs cursor-pointer ${
            scratchOpen
              ? "border-teal-400/50 bg-teal-500/20 text-teal-200"
              : "border-white/10 bg-white/5 text-zinc-300 hover:border-white/20"
          }`}
        >
          <StickyNote className="size-3.5 text-teal-300" />
          <span>闪念便签</span>
          {notes.length > 0 ? (
            <span className="rounded-full bg-teal-400 px-1.5 font-mono-num text-[10px] font-bold text-black">
              {notes.length}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={toggleZen}
          title={zenMode ? "退出全屏禅定 (Esc / F)" : "全屏禅定模式 (F)"}
          className="flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-300 hover:border-white/20 hover:text-white cursor-pointer"
        >
          {zenMode ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </div>

      {/* Heading & Status */}
      <div className="space-y-1.5">
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          {subjectName}
          {taskTitle ? <span className="text-zinc-400 font-normal"> · {taskTitle}</span> : null}
        </h1>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-0.5 text-xs text-zinc-300">
          <span className={`size-2 rounded-full ${running ? "bg-teal-400 animate-pulse" : "bg-amber-400"}`} />
          <span>{running ? "深度专注中" : "已暂停"}</span>
          <span className="text-zinc-600">·</span>
          <span className="font-mono-num text-teal-300">{timerLabel}</span>
        </div>
      </div>

      {/* 60-Second Precision Sweeping Watch Dial */}
      <div
        className={`relative mt-7 grid place-items-center rounded-full border border-white/10 bg-[#0c1115] shadow-[0_18px_55px_rgba(0,0,0,0.65)] transition-all ${
          zenMode ? "size-80 sm:size-96" : "size-64 sm:size-72 md:size-80"
        }`}
      >
        <svg className="absolute inset-0 size-full p-4 pointer-events-none" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1.5" />
          {Array.from({ length: 60 }).map((_, i) => {
            const rad = ((i * 6 - 90) * Math.PI) / 180;
            const major = i % 5 === 0;
            const lit = running && i <= currentSec;
            const rOut = 44;
            const rIn = rOut - (major ? 4 : 2);
            return (
              <line
                key={i}
                x1={50 + rOut * Math.cos(rad)}
                y1={50 + rOut * Math.sin(rad)}
                x2={50 + rIn * Math.cos(rad)}
                y2={50 + rIn * Math.sin(rad)}
                stroke={lit ? accentColor : major ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.1)"}
                strokeWidth={major ? "1.2" : "0.75"}
                strokeLinecap="round"
              />
            );
          })}
          <line
            x1="50"
            y1="50"
            x2="50"
            y2="14"
            stroke={running ? accentColor : "#fbbf24"}
            strokeWidth="1.5"
            strokeLinecap="round"
            style={{
              transformOrigin: "50px 50px",
              transform: `rotate(${secondAngle}deg)`,
              transition: "transform 0.3s cubic-bezier(0.4, 2, 0.55, 0.44)",
            }}
          />
          <circle cx="50" cy="50" r="2.8" fill={running ? accentColor : "#fbbf24"} />
          <circle cx="50" cy="50" r="1.1" fill="#070b0d" />
        </svg>

        <div className="relative z-10 font-mono-num font-bold text-white tracking-tight">
          <div className={zenMode ? "text-6xl sm:text-7xl" : "text-5xl sm:text-6xl"}>
            {formatStopwatch(elapsedSecs)}
          </div>
        </div>
      </div>

      {/* Primary Action Controls */}
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Button
          variant={running ? "secondary" : "primary"}
          size="md"
          disabled={busy}
          onClick={() => void (running ? onPause() : onResume())}
          className="h-11 px-6"
        >
          {running ? <Pause className="size-4" /> : <Play className="size-4 fill-current" />}
          <span>{running ? "暂停" : "继续"}</span>
          <kbd className="hidden sm:inline rounded bg-white/10 px-1.5 py-0.5 font-mono-num text-[10px]">Space</kbd>
        </Button>

        <Button variant="primary" size="md" disabled={busy} onClick={() => void requestEnd()} className="h-11 px-6">
          <Square className="size-3.5 fill-current" />
          <span>结束并沉淀</span>
          <kbd className="hidden sm:inline rounded bg-black/20 px-1.5 py-0.5 font-mono-num text-[10px]">Enter</kbd>
        </Button>

        <Button variant="ghost" size="sm" onClick={() => void onCancel()}>
          <X className="size-3.5" /> 放弃本轮
        </Button>
      </div>

      {/* Floating Scratchpad Popover */}
      {scratchOpen ? (
        <Card className="mt-5 w-full max-w-md border-teal-400/30 bg-[#0d1419] p-3 text-left space-y-2.5">
          <div className="flex items-center justify-between text-xs text-teal-200">
            <span>专注闪念便签（收口时自动带入产出总结）</span>
            <button type="button" onClick={() => setScratchOpen(false)} className="text-zinc-400 hover:text-white cursor-pointer">
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              ref={inputRef}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addScratchNote();
                }
              }}
              placeholder="随手记一句卡点或灵感，Enter 保存..."
              className="h-8 flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 text-xs text-white"
            />
            <Button variant="secondary" size="sm" onClick={addScratchNote}>
              记下
            </Button>
          </div>
          {notes.length > 0 ? (
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {notes.map((n, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1 text-xs text-zinc-200">
                  <span className="truncate">• {n}</span>
                  <button
                    type="button"
                    onClick={() => setNotes((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-zinc-500 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </Card>
      ) : null}

      {/* Confirm-End Modal */}
      {confirmEndOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-sm border-teal-400/35 bg-[#0e1419] p-5 space-y-4 text-left">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white">结束本轮专注并进入收口沉淀？</h3>
              <p className="text-xs text-zinc-400">
                当前累计 <span className="font-mono-num text-teal-300">{formatStopwatch(elapsedSecs)}</span>（计时已自动暂停，取消将继续走表）。
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => void cancelEnd()}>
                继续计时 (Esc)
              </Button>
              <Button variant="primary" size="sm" onClick={confirmEnd}>
                进入收口沉淀 (Enter)
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
