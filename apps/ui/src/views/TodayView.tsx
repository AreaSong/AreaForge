import { BookOpen, CheckCircle2, Circle, Flame, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../bridge/transport";
import { Badge, Button, Card, ProgressBar } from "../components/common/Primitives";
import type { AiCoachResponse, BootstrapPayload, NavTab } from "../types/domain";
import { daysUntilDate, formatMinutesBrief } from "../utils/format";

interface TodayViewProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNavigate: (tab: NavTab) => void;
  onStartTaskFocus: (subjectId: string, taskId: string | null, mins: number) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function TodayView({
  data,
  onRefresh,
  onNavigate,
  onStartTaskFocus,
  onNotify,
}: TodayViewProps) {
  const [newTitle, setNewTitle] = useState("");
  const [newSubjectId, setNewSubjectId] = useState(data.subjects[0]?.id ?? "");
  const [newMinutes, setNewMinutes] = useState(45);
  const [energy, setEnergy] = useState(data.todayReview?.energyScore ?? 4);
  const [highlight, setHighlight] = useState(data.todayReview?.highlight ?? "");
  const [nextFocus, setNextFocus] = useState(data.todayReview?.nextFocus ?? "");
  const [coach, setCoach] = useState<AiCoachResponse | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);

  const daysLeft = daysUntilDate(data.workspace.targetExamDate);
  const progress = Math.min(
    100,
    Math.round((data.todayFocusMinutes / Math.max(1, data.workspace.dailyGoalMinutes)) * 100),
  );
  const completedCount = data.tasks.filter((t) => t.completed).length;

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newSubjectId) return;
    await forgeApi.upsertTask({
      workspaceId: data.workspace.id,
      subjectId: newSubjectId,
      title: newTitle.trim(),
      estimatedMinutes: newMinutes,
      priority: 2,
    });
    setNewTitle("");
    await onRefresh();
    onNotify("已添加今日任务");
  }

  async function handleSaveReview() {
    await forgeApi.saveDailyReview({
      workspaceId: data.workspace.id,
      energyScore: energy,
      highlight,
      nextFocus,
    });
    await onRefresh();
    onNotify("今日复盘已保存");
  }

  async function handleAskCoach() {
    setCoachLoading(true);
    try {
      const res = await forgeApi.generateAiCoach(
        data.settings.syncServerUrl,
        data.settings.syncToken,
      );
      setCoach(res);
    } catch {
      onNotify("获取督战建议失败");
    } finally {
      setCoachLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Hero Strip */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 flex flex-col justify-between gap-4 border-teal-400/20 bg-gradient-to-br from-[#0e1b1f] to-[#0b1215]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge tone="teal">下一步最优行动</Badge>
                {daysLeft !== null ? (
                  <Badge tone="neutral">距目标 {daysLeft} 天</Badge>
                ) : null}
              </div>
              <h2 className="text-lg font-bold tracking-tight text-white">
                {data.nextAction.title}
              </h2>
              <p className="text-xs text-zinc-400">{data.nextAction.reason}</p>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                if (data.nextAction.kind === "review_due_cards") {
                  onNavigate("vault");
                } else if (data.nextAction.kind === "resume_focus") {
                  onNavigate("focus");
                } else {
                  const sid = data.nextAction.subjectId ?? data.subjects[0]?.id;
                  if (sid) void onStartTaskFocus(sid, data.nextAction.taskId, 45);
                }
              }}
            >
              <Flame className="size-4" />
              {data.nextAction.kind === "review_due_cards" ? "立刻刷卡" : "立刻开始"}
            </Button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">
                今日有效专注 <strong className="font-mono-num text-white">{formatMinutesBrief(data.todayFocusMinutes)}</strong> / 目标 {formatMinutesBrief(data.workspace.dailyGoalMinutes)}
              </span>
              <span className="font-mono-num text-teal-300">{progress}%</span>
            </div>
            <ProgressBar percent={progress} />
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">FSRS 间隔复习队列</span>
            <Badge tone={data.dueCardIds.length > 0 ? "amber" : "teal"}>
              {data.dueCardIds.length > 0 ? `${data.dueCardIds.length} 张到期` : "已清空"}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-white/[0.03] p-2.5 border border-white/5">
              <div className="font-mono-num text-xl font-bold text-white">{data.dueCardIds.length}</div>
              <div className="text-[11px] text-zinc-400">待复习错题/卡</div>
            </div>
            <div className="rounded-xl bg-white/[0.03] p-2.5 border border-white/5">
              <div className="font-mono-num text-xl font-bold text-teal-300">
                {completedCount}/{data.tasks.length}
              </div>
              <div className="text-[11px] text-zinc-400">今日任务进度</div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" className="flex-1" onClick={() => onNavigate("vault")}>
              <BookOpen className="size-3.5" /> 进入刷题
            </Button>
            <Button variant="secondary" size="sm" className="flex-1" onClick={handleAskCoach} disabled={coachLoading}>
              <Sparkles className="size-3.5 text-teal-300" /> {coachLoading ? "分析中" : "AI 督战"}
            </Button>
          </div>
        </Card>
      </div>

      {coach ? (
        <Card className="border-teal-400/25 bg-teal-950/20 space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-teal-200">
              <Sparkles className="size-3.5" /> 今日督战诊断
            </span>
            <Badge tone="teal">
              {coach.source === "openai_compatible" ? "AI 模型" : "本地规则引擎"}
            </Badge>
          </div>
          <p className="text-sm font-medium text-white">{coach.headline}</p>
          <ul className="space-y-1 text-xs text-zinc-300">
            {coach.actions.map((act, i) => (
              <li key={i}>• {act}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      {/* Tasks & Daily Review */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">今日行动清单</h3>
            <span className="text-xs text-zinc-500">点击右侧火箭直接带入专注秒表</span>
          </div>

          <form onSubmit={handleAddTask} className="flex flex-wrap gap-2">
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
              placeholder="新增一项可执行学习任务（如：二刷 2023 高数第 18 题）"
              className="h-9 min-w-[180px] flex-1 rounded-xl border border-white/10 bg-black/35 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/60 focus:outline-none"
            />
            <select
              value={newMinutes}
              onChange={(e) => setNewMinutes(Number(e.target.value))}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-300"
            >
              {[25, 45, 60, 90].map((m) => (
                <option key={m} value={m}>
                  {m}m
                </option>
              ))}
            </select>
            <Button type="submit" variant="primary" size="md">
              <Plus className="size-4" /> 添加
            </Button>
          </form>

          <div className="divide-y divide-white/[0.06]">
            {data.tasks.map((task) => {
              const subj = data.subjects.find((s) => s.id === task.subjectId);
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
                      <CheckCircle2 className="size-4.5 shrink-0 text-teal-400" />
                    ) : (
                      <Circle className="size-4.5 shrink-0 text-zinc-500 hover:text-teal-300" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm ${
                          task.completed ? "text-zinc-500 line-through" : "text-zinc-100"
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500">
                        <span style={{ color: subj?.color ?? "#2dd4bf" }}>{subj?.name ?? "科目"}</span>
                        <span className="font-mono-num">{task.estimatedMinutes} 分钟</span>
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1">
                    {!task.completed ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        title="带入专注秒表"
                        onClick={() => void onStartTaskFocus(task.subjectId, task.id, task.estimatedMinutes)}
                      >
                        <Flame className="size-3.5 text-teal-300" />
                      </Button>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      title="删除任务"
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
            {data.tasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">今日暂无任务，添加一项立刻开始推进。</p>
            ) : null}
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">每日一句话复盘</h3>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setEnergy(lv)}
                  className={`size-6 rounded-md font-mono-num text-xs cursor-pointer ${
                    energy >= lv ? "bg-teal-400/25 text-teal-200" : "bg-white/5 text-zinc-500"
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={3}
            value={highlight}
            onChange={(e) => setHighlight(e.target.value)}
            placeholder="今天最扎实的一个突破或错因..."
            className="w-full rounded-xl border border-white/10 bg-black/35 p-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/60 focus:outline-none"
          />
          <textarea
            rows={2}
            value={nextFocus}
            onChange={(e) => setNextFocus(e.target.value)}
            placeholder="明天醒来第一件要啃的事..."
            className="w-full rounded-xl border border-white/10 bg-black/35 p-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/60 focus:outline-none"
          />
          <Button variant="secondary" className="w-full" onClick={handleSaveReview}>
            保存今日复盘
          </Button>
        </Card>
      </div>
    </div>
  );
}
