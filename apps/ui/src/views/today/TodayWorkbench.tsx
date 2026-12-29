import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit3,
  Flame,
  Play,
  Plus,
  Scissors,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary, StudyTask } from "../../types/domain";
import { daysUntilDate } from "../../utils/format";
import { DebtReorderModal, TaskDetailModal } from "../roadmap/TaskDetailModal";
import { TodayFactsPanel } from "./TodayFactsPanel";

interface TodayWorkbenchProps {
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onStartTaskFocus: (subjectId: string, taskId: string | null, mins: number) => Promise<void>;
  onNotify: (msg: string) => void;
}

function shiftDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function TodayWorkbench({
  data,
  insights,
  onRefresh,
  onNavigate,
  onStartTaskFocus,
  onNotify,
}: TodayWorkbenchProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [queueTab, setQueueTab] = useState<"tasks" | "reviews" | "mistakes">("tasks");
  const [newTitle, setNewTitle] = useState("");
  const [newSubjectId, setNewSubjectId] = useState(data.subjects[0]?.id ?? "");
  const [newMins, setNewMins] = useState(45);
  const [detailTask, setDetailTask] = useState<StudyTask | null>(null);
  const [debtOpen, setDebtOpen] = useState(false);

  const taskById = new Map(data.tasks.map((t) => [t.id, t]));

  const daysLeft = daysUntilDate(data.workspace.targetExamDate);
  const dayTasks = data.tasks.filter((t) => t.plannedDate === selectedDate);
  const overdueTasks = data.tasks.filter((t) => !t.completed && t.plannedDate < todayStr);
  const dueCards = data.cards.filter((c) => data.dueCardIds.includes(c.id));
  const mistakes = data.cards.filter((c) => c.kind === "mistake");

  // 分组汇总（例如 408 统考）
  const groupTotals = data.subjects.reduce<Record<string, number>>((acc, s) => {
    if (!s.groupName) return acc;
    const mins = insights?.subjectInsights.find((x) => x.subjectId === s.id)?.focusMinutes7d ?? 0;
    acc[s.groupName] = (acc[s.groupName] ?? 0) + mins;
    return acc;
  }, {});

  async function handleAddTask(asDraft: boolean) {
    if (!newTitle.trim() || !newSubjectId) return;
    if (asDraft) {
      await forgeApi.upsertPlanDraft({
        workspaceId: data.workspace.id,
        source: "manual",
        category: "task",
        subjectId: newSubjectId,
        title: newTitle.trim(),
        suggestedDate: selectedDate,
        estimatedMinutes: newMins,
      });
      onNotify("已存入投入草稿箱");
    } else {
      await forgeApi.upsertTask({
        workspaceId: data.workspace.id,
        subjectId: newSubjectId,
        title: newTitle.trim(),
        plannedDate: selectedDate,
        estimatedMinutes: newMins,
        priority: 2,
      });
      onNotify("已添加正式任务");
    }
    setNewTitle("");
    await onRefresh();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ACTION CENTER · 今日行动中心"
        title={selectedDate === todayStr ? "今日行动与闭环控制台" : `${selectedDate} 历史/前瞻计划`}
        subtitle="优先处理到期复习与高优任务；逾期欠账显式处理，不默默堆积制造焦虑。"
        actions={
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 text-xs">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
              className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="px-2 font-mono-num text-zinc-200 hover:text-teal-300 cursor-pointer"
            >
              {selectedDate} {selectedDate === todayStr ? "· 今日" : ""}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
              className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left 8 Cols: Recommended Action + 7-Subject Sparkline Grid + Overdue Debt + Queue */}
        <div className="lg:col-span-8 space-y-4">
          {/* Primary Next Action Hero */}
          <Card className="border-teal-400/25 bg-gradient-to-br from-[#0f1d22] to-[#0b1216] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="teal">今日首要推荐行动</Badge>
                {daysLeft !== null ? <Badge tone="neutral">距目标考日 {daysLeft} 天</Badge> : null}
                <Badge tone="emerald">连续 {insights?.streakDays ?? 1} 天</Badge>
              </div>
              <h2 className="text-lg font-bold text-white">{data.nextAction.title}</h2>
              <p className="text-xs text-zinc-400">{data.nextAction.reason}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                onClick={() => {
                  if (data.nextAction.kind === "review_due_cards") onNavigate("/knowledge/reviews");
                  else if (data.nextAction.kind === "resume_focus") onNavigate("/focus");
                  else {
                    const sid = data.nextAction.subjectId ?? data.subjects[0]?.id;
                    if (sid) void onStartTaskFocus(sid, data.nextAction.taskId, 25);
                  }
                }}
              >
                <Flame className="size-4" />
                {data.nextAction.kind === "review_due_cards" ? "立刻刷卡" : "直接开始 25m"}
              </Button>
              <Button variant="secondary" onClick={() => onNavigate("/focus")}>
                进入计时台
              </Button>
            </div>
          </Card>

          {/* 临时专注计时 · 7 科目直达卡片网格 + 7日 Sparkline */}
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="af-eyebrow">SUBJECT QUICK LAUNCH</div>
                <h3 className="text-sm font-semibold text-white">临时专注计时 · 各科目直达</h3>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-zinc-400">
                {Object.entries(groupTotals).map(([grp, mins]) => (
                  <span key={grp} className="rounded-md bg-white/[0.04] px-2 py-0.5 font-mono-num">
                    {grp} · {mins}m/周
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {data.subjects.map((s) => {
                const info = insights?.subjectInsights.find((x) => x.subjectId === s.id);
                const spark = info?.sparkline7d ?? [0, 0, 0, 0, 0, 0, 0];
                const todaySubjMins = spark[spark.length - 1] ?? 0;
                return (
                  <div
                    key={s.id}
                    className="forge-tile rounded-xl p-3 flex flex-col justify-between gap-2 hover:border-white/15 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                        <span className="truncate text-xs font-semibold text-zinc-100">{s.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void onStartTaskFocus(s.id, null, 45)}
                        className="inline-flex h-6 items-center gap-1 rounded-md bg-teal-400/15 px-2 text-[11px] font-medium text-teal-200 hover:bg-teal-400/25 cursor-pointer"
                      >
                        <Play className="size-2.5" /> 开始
                      </button>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <span className="font-mono-num text-[11px] text-zinc-400">
                        今日 {todaySubjMins}m · 7日 {info?.focusMinutes7d ?? 0}m
                      </span>
                      <MiniSparkline values={spark} color={s.color} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Overdue Debt Pool (if any) */}
          {overdueTasks.length > 0 ? (
            <Card className="border-rose-400/25 bg-rose-950/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-rose-200">
                  逾期任务债务池（{overdueTasks.length} 项昨日及以前未完）
                </span>
                <Button variant="secondary" size="sm" onClick={() => setDebtOpen(true)}>
                  <CalendarClock className="size-3.5 text-amber-300" /> 智能重排欠账
                </Button>
              </div>
              <div className="space-y-1.5">
                {overdueTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/15 bg-black/25 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="text-zinc-100">{t.title}</span>
                      <span className="ml-2 font-mono-num text-[10px] text-rose-300">原定 {t.plannedDate}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={async () => {
                          await forgeApi.upsertTask({ ...t, plannedDate: todayStr });
                          await onRefresh();
                          onNotify("已结转至今日清单");
                        }}
                      >
                        结转今日
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="拆小为 25 分钟保底并移到今日"
                        onClick={async () => {
                          await forgeApi.upsertTask({
                            ...t,
                            title: `【拆小25m】${t.title}`,
                            plannedDate: todayStr,
                            estimatedMinutes: 25,
                          });
                          await onRefresh();
                          onNotify("已拆小为 25 分钟最小任务");
                        }}
                      >
                        <Scissors className="size-3.5" /> 拆小
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          await forgeApi.deleteTask(t.id);
                          await onRefresh();
                        }}
                      >
                        <Trash2 className="size-3.5 text-zinc-500" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {/* Follow-up Queue: Tasks / Reviews / Mistakes */}
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ["tasks", `今日任务 (${dayTasks.length})`],
                    ["reviews", `到期复习 (${dueCards.length})`],
                    ["mistakes", `重点错题 (${mistakes.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setQueueTab(id)}
                    className={`rounded-lg px-3 py-1 text-xs cursor-pointer ${
                      queueTab === id
                        ? "bg-teal-400/20 text-teal-200 font-medium border border-teal-400/30"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {queueTab === "tasks" ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={newSubjectId}
                    onChange={(e) => setNewSubjectId(e.target.value)}
                    className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
                  >
                    {data.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="新增行动任务（支持一键直达正式计划或存草稿箱）..."
                    className="h-9 min-w-[180px] flex-1 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-zinc-100 focus:border-teal-400/60 focus:outline-none"
                  />
                  <select
                    value={newMins}
                    onChange={(e) => setNewMins(Number(e.target.value))}
                    className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-300"
                  >
                    {[15, 25, 45, 60, 90].map((m) => (
                      <option key={m} value={m}>
                        {m}m
                      </option>
                    ))}
                  </select>
                  <Button variant="secondary" size="sm" onClick={() => void handleAddTask(true)}>
                    存草稿
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => void handleAddTask(false)}>
                    <Plus className="size-3.5" /> 直达计划
                  </Button>
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {dayTasks.map((task) => {
                    const subj = data.subjects.find((s) => s.id === task.subjectId);
                    const blocked = (data.taskMeta[task.id]?.prerequisiteIds ?? []).some(
                      (pid) => taskById.get(pid) && !taskById.get(pid)!.completed,
                    );
                    return (
                      <div key={task.id} className="flex items-center justify-between gap-2 py-2.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await forgeApi.toggleTask(task.id, !task.completed);
                            await onRefresh();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                        >
                          {task.completed ? (
                            <CheckCircle2 className="size-4 shrink-0 text-teal-400" />
                          ) : (
                            <Circle className="size-4 shrink-0 text-zinc-500 hover:text-teal-300" />
                          )}
                          <div className="min-w-0">
                            <div className={`truncate text-sm ${task.completed ? "text-zinc-500 line-through" : "text-zinc-100"}`}>
                              {task.title}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                              <span style={{ color: subj?.color }}>{subj?.name}</span>
                              <span className="font-mono-num">{task.estimatedMinutes} 分钟</span>
                              {blocked ? <Badge tone="amber">前置未完</Badge> : null}
                            </div>
                          </div>
                        </button>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" title="任务详情与前置依赖" onClick={() => setDetailTask(task)}>
                            <Edit3 className="size-3.5 text-zinc-400 hover:text-teal-200" />
                          </Button>
                          {!task.completed ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void onStartTaskFocus(task.subjectId, task.id, task.estimatedMinutes)}
                            >
                              <Flame className="size-3.5 text-teal-300" />
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await forgeApi.deleteTask(task.id);
                              await onRefresh();
                            }}
                          >
                            <Trash2 className="size-3.5 text-zinc-500 hover:text-rose-300" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                  {dayTasks.length === 0 ? (
                    <p className="py-6 text-center text-xs text-zinc-500">
                      当日暂无任务。点击上方添加最小任务，或直接挑选任意科目开始 25m 专注。
                    </p>
                  ) : null}
                </div>
              </>
            ) : queueTab === "reviews" ? (
              <div className="space-y-2">
                {dueCards.slice(0, 5).map((c) => (
                  <div key={c.id} className="forge-tile flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                    <span className="truncate text-zinc-200">{c.front}</span>
                    <Button variant="ghost" size="sm" onClick={() => onNavigate("/knowledge/reviews")}>
                      去刷卡 <ArrowRight className="size-3" />
                    </Button>
                  </div>
                ))}
                {dueCards.length === 0 ? (
                  <p className="py-5 text-center text-xs text-zinc-500">今日到期 FSRS 队列已清空。</p>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2">
                {mistakes.slice(0, 5).map((c) => (
                  <div key={c.id} className="forge-tile flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                    <span className="truncate text-zinc-200">{c.front}</span>
                    <Button variant="ghost" size="sm" onClick={() => onNavigate("/knowledge/mistakes")}>
                      专项练习 <ArrowRight className="size-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right 4 Cols: Today Learning Loop Facts + 24h Distribution + Recovery Ladder */}
        <div className="lg:col-span-4">
          <TodayFactsPanel
            data={data}
            insights={insights}
            selectedDate={selectedDate}
            onNavigate={onNavigate}
            onRefresh={onRefresh}
            onNotify={onNotify}
          />
        </div>
      </div>
      <TaskDetailModal
        task={detailTask}
        data={data}
        onClose={() => setDetailTask(null)}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />
      <DebtReorderModal
        open={debtOpen}
        workspaceId={data.workspace.id}
        onClose={() => setDebtOpen(false)}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />
    </div>
  );
}

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(20, ...values);
  const w = 68;
  const h = 22;
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * w;
      const y = h - 2 - (v / max) * (h - 5);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg width={w} height={h} className="shrink-0 overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" points={pts} />
    </svg>
  );
}
