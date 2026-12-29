import { Clock, Flame, Minus, Pause, Play, Plus, Square, X } from "lucide-react";
import { useEffect, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";
import { formatMinutesBrief, formatStopwatch } from "../../utils/format";
import { FocusCloseoutPanel } from "./FocusCloseoutPanel";

const PRESETS = [
  { mode: "flow", label: "自由心流", mins: 45 },
  { mode: "pomo25", label: "25m 番茄", mins: 25 },
  { mode: "spec45", label: "45m 专项", mins: 45 },
  { mode: "deep60", label: "60m 强化", mins: 60 },
  { mode: "deep90", label: "90m 深度", mins: 90 },
] as const;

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
  const [subjectId, setSubjectId] = useState(active?.subjectId ?? data.subjects[0]?.id ?? "");
  const [mode, setMode] = useState<string>(active?.mode ?? "spec45");
  const [goalMinutes, setGoalMinutes] = useState(active?.goalMinutes ?? 45);
  const [closing, setClosing] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualMins, setManualMins] = useState(40);
  const [manualNote, setManualNote] = useState("");

  const currentSubject = data.subjects.find((s) => s.id === (active?.subjectId ?? subjectId));
  const subjInsight = insights?.subjectInsights.find((s) => s.subjectId === currentSubject?.id);
  const openTasksForSubj = data.tasks.filter((t) => !t.completed && t.subjectId === currentSubject?.id).length;

  async function handleStart() {
    if (!subjectId || active) return;
    await forgeApi.startFocus({
      workspaceId: data.workspace.id,
      subjectId,
      mode,
      goalMinutes,
    });
    await onRefresh();
    onNotify(`已开启「${currentSubject?.name ?? "科目"}」专注计时`);
  }

  async function handleManualLog(e: React.FormEvent) {
    e.preventDefault();
    if (!subjectId) return;
    await forgeApi.logManualFocus({
      workspaceId: data.workspace.id,
      subjectId,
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (active || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 9 && data.subjects[num - 1]) {
        setSubjectId(data.subjects[num - 1].id);
      } else if (e.key === "+" || e.key === "=") {
        setGoalMinutes((m) => Math.min(180, m + 5));
      } else if (e.key === "-") {
        setGoalMinutes((m) => Math.max(5, m - 5));
      } else if (e.key === "Enter" && !manualOpen) {
        void handleStart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const goalSecs = (active?.goalMinutes ?? goalMinutes) * 60;
  const pct = Math.min(100, Math.round((elapsedSecs / Math.max(1, goalSecs)) * 100));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="FOCUS WORKBENCH · 开始学习"
        title="零阻力沉浸开钟台"
        subtitle="科目是开始学习的唯一必选项；多标签页与多端单实例互斥，离开页面计时后台继续。"
        actions={
          <Button variant="secondary" size="sm" onClick={() => setManualOpen((v) => !v)}>
            <Clock className="size-3.5 text-teal-300" /> 忘开表手动补录
          </Button>
        }
      />

      {manualOpen ? (
        <Card className="border-teal-400/25">
          <form onSubmit={handleManualLog} className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-teal-200">补录专注：</span>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-8 rounded-lg border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
            >
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={5}
              max={240}
              value={manualMins}
              onChange={(e) => setManualMins(Number(e.target.value) || 30)}
              className="h-8 w-20 rounded-lg border border-white/10 bg-black/40 px-2 text-xs text-zinc-100"
            />
            <span className="text-xs text-zinc-400">分钟</span>
            <input
              value={manualNote}
              onChange={(e) => setManualNote(e.target.value)}
              placeholder="简短学习产出..."
              className="h-8 min-w-[180px] flex-1 rounded-lg border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
            />
            <Button type="submit" variant="primary" size="sm">
              入库
            </Button>
          </form>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Circular Dial & Subject Battle Stats */}
        <Card className="lg:col-span-7 flex flex-col justify-between gap-5 p-6 bg-gradient-to-b from-[#0f1a1f] to-[#0b1115] border-teal-400/20">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge tone="teal">连续备考 {insights?.streakDays ?? 1} 天</Badge>
            <Badge tone="neutral">今日已专注 {data.todayFocusMinutes}m</Badge>
            <Badge tone="emerald">今日有效 {data.todayEffectiveMinutes}m · {data.recentSessions.length} 次沉淀</Badge>
          </div>

          <div className="flex flex-col items-center justify-center gap-4 py-2">
            <div className="relative flex size-56 items-center justify-center rounded-full border border-white/10 bg-[#080d10] shadow-[0_0_40px_rgba(45,212,191,0.12)]">
              <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 220 220">
                <circle cx="110" cy="110" r="100" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
                <circle
                  cx="110"
                  cy="110"
                  r="100"
                  fill="none"
                  stroke={currentSubject?.color ?? "#2dd4bf"}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={628}
                  strokeDashoffset={628 - (628 * pct) / 100}
                />
              </svg>
              <div className="relative text-center space-y-1">
                <div className="text-[11px] font-medium text-teal-300">
                  {active ? (active.status === "running" ? "心流进行中" : "已暂停") : PRESETS.find((p) => p.mode === mode)?.label}
                </div>
                <div className="font-mono-num text-4xl font-bold tracking-tight text-white">
                  {active ? formatStopwatch(elapsedSecs) : `${String(goalMinutes).padStart(2, "0")}:00`}
                </div>
                <div className="text-xs text-zinc-400">{currentSubject?.name ?? "请选择科目"}</div>
              </div>
            </div>

            {!active ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => setGoalMinutes((m) => Math.max(5, m - 5))}>
                  <Minus className="size-3.5" />
                </Button>
                {PRESETS.map((p) => (
                  <button
                    key={p.mode}
                    type="button"
                    onClick={() => {
                      setMode(p.mode);
                      setGoalMinutes(p.mins);
                    }}
                    className={`rounded-full px-3 py-1 text-xs cursor-pointer transition-colors ${
                      mode === p.mode
                        ? "bg-teal-400/20 text-teal-200 border border-teal-400/35 font-medium"
                        : "border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                <Button variant="ghost" size="sm" onClick={() => setGoalMinutes((m) => Math.min(180, m + 5))}>
                  <Plus className="size-3.5" />
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  variant="primary"
                  onClick={async () => {
                    if (active.status === "running") await forgeApi.pauseFocus(active.id);
                    else await forgeApi.resumeFocus(active.id);
                    await onRefresh();
                  }}
                >
                  {active.status === "running" ? <><Pause className="size-4" /> 暂停</> : <><Play className="size-4" /> 继续</>}
                </Button>
                <Button variant="secondary" onClick={() => setClosing(true)}>
                  <Square className="size-3.5 text-teal-300" /> 完成并收口
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await forgeApi.cancelFocus(active.id);
                    setClosing(false);
                    await onRefresh();
                    onNotify("已取消本轮计时");
                  }}
                >
                  <X className="size-3.5" /> 放弃
                </Button>
              </div>
            )}
          </div>

          {/* Current Subject Battle Stats */}
          <div className="grid grid-cols-3 gap-2 border-t border-white/[0.07] pt-3 text-center">
            <div className="forge-tile rounded-xl p-2">
              <div className="font-mono-num text-sm font-bold text-white">
                {formatMinutesBrief(subjInsight?.focusMinutes7d ?? 0)}
              </div>
              <div className="text-[10px] text-zinc-500">本周本科目投入</div>
            </div>
            <div className="forge-tile rounded-xl p-2">
              <div className="font-mono-num text-sm font-bold text-teal-300">
                {subjInsight?.conversionPercent ?? 0}%
              </div>
              <div className="text-[10px] text-zinc-500">有效专注转化率</div>
            </div>
            <div className="forge-tile rounded-xl p-2">
              <div className="font-mono-num text-sm font-bold text-amber-300">{openTasksForSubj} 项</div>
              <div className="text-[10px] text-zinc-500">本科目待办任务</div>
            </div>
          </div>
        </Card>

        {/* Right: FOCUS SETUP — 7-Subject Numbered Grid */}
        <Card className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <div className="af-eyebrow">FOCUS SETUP</div>
              <h3 className="text-sm font-semibold text-white">按数字键 1~7 极速选科启程</h3>
              <p className="text-[11px] text-zinc-500">快捷键：1~7 选科目 · +/- 调时 · Enter 启程</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {data.subjects.map((s, idx) => {
                const selected = (active?.subjectId ?? subjectId) === s.id;
                const info = insights?.subjectInsights.find((x) => x.subjectId === s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={Boolean(active)}
                    onClick={() => setSubjectId(s.id)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer disabled:opacity-65 ${
                      selected
                        ? "border-teal-400/50 bg-teal-400/12 text-white shadow-[0_0_16px_rgba(45,212,191,0.12)]"
                        : "border-white/[0.07] bg-white/[0.025] text-zinc-300 hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-white/[0.06] font-mono-num text-[11px] text-zinc-400">
                        {idx + 1}
                      </span>
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                      <span className="truncate text-xs font-medium">{s.name}</span>
                      {s.groupName ? (
                        <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-500">
                          {s.groupName}
                        </span>
                      ) : null}
                    </span>
                    <span className="font-mono-num text-[11px] text-zinc-500">
                      {info?.focusMinutes7d ?? 0}m/周
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            variant="primary"
            className="h-11 w-full text-sm"
            disabled={Boolean(active) || !subjectId}
            onClick={() => void handleStart()}
          >
            <Flame className="size-4" />
            {active ? "当前会话进行中" : `开始【${currentSubject?.name ?? "科目"}】专注`}
          </Button>
        </Card>
      </div>

      {active && closing ? (
        <FocusCloseoutPanel
          active={active}
          elapsedSecs={elapsedSecs}
          onDone={async () => {
            setClosing(false);
            await onRefresh();
          }}
          onCancel={() => setClosing(false)}
          onNotify={onNotify}
        />
      ) : null}
    </div>
  );
}
