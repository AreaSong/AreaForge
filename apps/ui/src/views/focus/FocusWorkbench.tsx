import { BookOpen, Clock, ListTodo, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Button, Card } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";
import { FocusCloseoutPanel } from "./FocusCloseoutPanel";
import { FOCUS_DURATION_PRESETS, FocusHeroDial } from "./FocusHeroDial";
import { FocusRunningStage } from "./FocusRunningStage";

interface FocusWorkbenchProps {
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  elapsedSecs: number;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function FocusWorkbench({
  data,
  insights,
  elapsedSecs,
  onRefresh,
  onNotify,
}: FocusWorkbenchProps) {
  const active = data.activeFocus;
  const [subjectId, setSubjectId] = useState(active?.subjectId ?? "");
  const [taskId, setTaskId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(0); // 0 = 自由心流（与线上默认一致）
  const [closing, setClosing] = useState(false);
  const [closeoutSummary, setCloseoutSummary] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualMins, setManualMins] = useState(40);
  const [manualNote, setManualNote] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedSubject = useMemo(
    () => data.subjects.find((s) => s.id === (active?.subjectId ?? subjectId)) ?? null,
    [data.subjects, active?.subjectId, subjectId],
  );

  const relatedTasks = useMemo(
    () =>
      selectedSubject
        ? data.tasks.filter((t) => !t.completed && t.subjectId === selectedSubject.id)
        : [],
    [data.tasks, selectedSubject],
  );

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todaySessionsCount = data.recentSessions.filter((s) =>
    s.startedAt.startsWith(todayPrefix),
  ).length;

  const handleStart = useCallback(async () => {
    if (!subjectId || active || busy) return;
    setBusy(true);
    try {
      const matched = FOCUS_DURATION_PRESETS.find((p) => p.value === durationMinutes);
      const mode = durationMinutes === 0 ? "flow" : matched?.mode ?? "spec45";
      await forgeApi.startFocus({
        workspaceId: data.workspace.id,
        subjectId,
        taskId: taskId || null,
        mode,
        goalMinutes: durationMinutes === 0 ? 60 : durationMinutes,
      });
      await onRefresh();
      onNotify(`已开启「${selectedSubject?.name ?? "科目"}」专注计时`);
    } finally {
      setBusy(false);
    }
  }, [active, busy, data.workspace.id, durationMinutes, onNotify, onRefresh, selectedSubject?.name, subjectId, taskId]);

  useEffect(() => {
    if (active) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const num = Number(e.key);
      if (num >= 1 && num <= 9 && data.subjects[num - 1]) {
        setSubjectId(data.subjects[num - 1].id);
        setTaskId("");
      } else if (e.key === "ArrowRight" || e.key === "+" || e.key === "=" || e.key === "]") {
        e.preventDefault();
        setDurationMinutes((m) => (m === 0 ? 25 : Math.min(180, m + 5)));
      } else if (e.key === "ArrowLeft" || e.key === "-" || e.key === "[") {
        e.preventDefault();
        setDurationMinutes((m) => (m <= 5 ? 0 : m - 5));
      } else if (e.key === "Enter" && !manualOpen && subjectId) {
        e.preventDefault();
        void handleStart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, data.subjects, handleStart, manualOpen, subjectId]);

  async function handleManualLog(e: React.FormEvent) {
    e.preventDefault();
    const targetSubj = subjectId || data.subjects[0]?.id;
    if (!targetSubj) return;
    await forgeApi.logManualFocus({
      workspaceId: data.workspace.id,
      subjectId: targetSubj,
      minutes: manualMins,
      effectiveMinutes: manualMins,
      understanding: 4,
      summary: manualNote.trim() || "手动补录专注记录",
    });
    setManualNote("");
    setManualOpen(false);
    await onRefresh();
    onNotify(`已补录 ${manualMins} 分钟专注事实`);
  }

  // Active Focus Session Stage (60s Sweeping Dial -> Closeout Panel)
  if (active) {
    const activeTask = active.taskId ? data.tasks.find((t) => t.id === active.taskId) : null;
    if (closing) {
      return (
        <div className="mx-auto w-full max-w-3xl py-4">
          <FocusCloseoutPanel
            active={active}
            elapsedSecs={elapsedSecs}
            initialSummary={closeoutSummary}
            onDone={async () => {
              setClosing(false);
              setCloseoutSummary("");
              await onRefresh();
            }}
            onCancel={() => setClosing(false)}
            onNotify={onNotify}
          />
        </div>
      );
    }
    return (
      <FocusRunningStage
        active={active}
        subjectName={selectedSubject?.name ?? "当前科目"}
        accentColor={selectedSubject?.color ?? "#2dd4bf"}
        taskTitle={activeTask?.title ?? null}
        elapsedSecs={elapsedSecs}
        onPause={async () => {
          await forgeApi.pauseFocus(active.id);
          await onRefresh();
        }}
        onResume={async () => {
          await forgeApi.resumeFocus(active.id);
          await onRefresh();
        }}
        onCancel={async () => {
          await forgeApi.cancelFocus(active.id);
          setClosing(false);
          await onRefresh();
          onNotify("已放弃本轮计时");
        }}
        onEnterCloseout={(scratchNotes) => {
          setCloseoutSummary(scratchNotes.join("；"));
          setClosing(true);
        }}
      />
    );
  }

  // Full-Viewport 2-Column Focus Launcher (1:1 to V1.3.0 /focus)
  return (
    <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
      <div className="lg:col-span-7 flex flex-col">
        <FocusHeroDial
          selectedSubject={selectedSubject}
          subjectsCount={data.subjects.length}
          todayFocusMinutes={data.todayFocusMinutes}
          todaySessionsCount={todaySessionsCount}
          streakDays={insights?.streakDays ?? 0}
          durationMinutes={durationMinutes}
          onDurationChange={setDurationMinutes}
          insights={insights}
          tasks={data.tasks}
          recentSessions={data.recentSessions}
        />
      </div>

      {/* Right Panel: FOCUS SETUP ("今天先学什么？") */}
      <aside className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-white/10 bg-[var(--af-surface-panel)]/70 p-4 sm:p-6 min-h-[32rem]">
        <div className="space-y-4 flex-1 overflow-y-auto pr-0.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-teal-300">
                <BookOpen className="size-4" />
                <span className="text-[11px] font-semibold uppercase tracking-wider">FOCUS SETUP</span>
              </div>
              <button
                type="button"
                onClick={() => setManualOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] text-zinc-400 hover:text-teal-200 cursor-pointer"
              >
                <Clock className="size-3" /> 忘开表补录
              </button>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">今天先学什么？</h1>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              科目是开始学习的唯一必选项。具体学了什么，结束后再按实际情况沉淀。
            </p>
          </div>

          {manualOpen ? (
            <Card className="border-teal-400/25 p-3 space-y-2">
              <form onSubmit={handleManualLog} className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={manualMins}
                    onChange={(e) => setManualMins(Number(e.target.value) || 30)}
                    className="h-8 w-20 rounded-lg border border-white/10 bg-black/40 px-2 font-mono-num text-xs text-white"
                  />
                  <span className="text-xs text-zinc-400">分钟</span>
                  <input
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder="简短产出..."
                    className="h-8 flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 text-xs text-white"
                  />
                  <Button type="submit" variant="primary" size="sm">
                    入库
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          <div className="space-y-2">
            <div className="text-xs text-zinc-300 font-medium">
              选择科目{" "}
              <span className="text-[11px] text-zinc-500">
                (按数字键 1-{Math.max(1, Math.min(data.subjects.length, 9))} 快捷选择)
              </span>
            </div>

            {/* 2-Column Subject Tile Grid (odd last item spans full width) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {data.subjects.map((subj, idx) => {
                const selected = subj.id === subjectId;
                const pendingCnt = data.tasks.filter((t) => !t.completed && t.subjectId === subj.id).length;
                const isLastOdd = idx === data.subjects.length - 1 && data.subjects.length % 2 !== 0;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => {
                      setSubjectId(subj.id);
                      setTaskId("");
                    }}
                    className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      isLastOdd ? "sm:col-span-2" : ""
                    } ${
                      selected
                        ? "border-teal-400 bg-teal-500/12 shadow-[0_0_20px_rgba(45,212,191,0.16)] ring-1 ring-teal-400/40"
                        : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-2 shrink-0 rounded-full ring-2 ring-white/10"
                          style={{ backgroundColor: subj.color }}
                        />
                        <span className={`truncate text-sm ${selected ? "text-white font-semibold" : "text-zinc-200 font-medium"}`}>
                          {subj.name}
                        </span>
                      </span>
                      {idx < 9 ? (
                        <kbd
                          className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-num text-[10px] ${
                            selected
                              ? "border-teal-400/45 bg-teal-500/20 text-teal-200"
                              : "border-white/10 bg-white/5 text-zinc-400"
                          }`}
                        >
                          {idx + 1}
                        </kbd>
                      ) : null}
                    </div>
                    <div className="mt-1.5 text-[11px] text-zinc-500">
                      {pendingCnt > 0 ? `${pendingCnt} 个待办任务` : "自由专注"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedSubject && relatedTasks.length > 0 ? (
            <div className="space-y-2 pt-1">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-zinc-300">
                  关联任务 <span className="text-zinc-500">（可选）</span>
                </span>
                <select
                  value={taskId}
                  onChange={(e) => setTaskId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
                >
                  <option value="">自由学习，结束时再归档内容</option>
                  {relatedTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.estimatedMinutes}m)
                    </option>
                  ))}
                </select>
              </label>

              <div className="rounded-xl border border-white/[0.08] bg-black/25 p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
                  <ListTodo className="size-3.5 text-teal-300" /> 待办参考 ({relatedTasks.length})
                </div>
                {relatedTasks.slice(0, 3).map((t) => (
                  <div key={t.id} className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="truncate pr-2">• {t.title}</span>
                    <span className="font-mono-num text-zinc-500 shrink-0">{t.estimatedMinutes}m</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Bottom Pinned Primary CTA */}
        <div className="pt-4 mt-4 border-t border-white/[0.06] space-y-2">
          <Button
            variant="primary"
            disabled={!subjectId || busy}
            onClick={() => void handleStart()}
            className="h-11 sm:h-12 w-full text-sm sm:text-base font-semibold"
          >
            <Play className="size-4 fill-current" />
            {selectedSubject ? `开始【${selectedSubject.name}】专注` : "开始学习"}
          </Button>
          <p className="text-center text-[11px] text-zinc-500">
            多标签页与设备自动单实例互斥 · 离开页面计时后台继续
          </p>
        </div>
      </aside>
    </div>
  );
}
