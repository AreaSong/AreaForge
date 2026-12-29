import { CheckCircle2, Pause, Play, PlusCircle, Square, X } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../bridge/transport";
import { Badge, Button, Card, ProgressBar } from "../components/common/Primitives";
import type { BootstrapPayload } from "../types/domain";
import { formatStopwatch } from "../utils/format";

interface FocusViewProps {
  data: BootstrapPayload;
  elapsedSecs: number;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function FocusView({ data, elapsedSecs, onRefresh, onNotify }: FocusViewProps) {
  const active = data.activeFocus;
  const [subjectId, setSubjectId] = useState(active?.subjectId ?? data.subjects[0]?.id ?? "");
  const [taskId, setTaskId] = useState<string>(active?.taskId ?? "");
  const [goalMinutes, setGoalMinutes] = useState(45);
  const [closing, setClosing] = useState(false);
  const [understanding, setUnderstanding] = useState(4);
  const [summary, setSummary] = useState("");
  const [markDone, setMarkDone] = useState(true);
  const [addCard, setAddCard] = useState(false);
  const [cardFront, setCardFront] = useState("");
  const [cardBack, setCardBack] = useState("");

  const currentSubject = data.subjects.find((s) => s.id === (active?.subjectId ?? subjectId));
  const goalSecs = (active?.goalMinutes ?? goalMinutes) * 60;
  const progress = Math.min(100, Math.round((elapsedSecs / Math.max(1, goalSecs)) * 100));

  async function handleStart() {
    if (!subjectId) return;
    await forgeApi.startFocus({
      workspaceId: data.workspace.id,
      subjectId,
      taskId: taskId || null,
      goalMinutes,
    });
    await onRefresh();
    onNotify("专注秒表已启动");
  }

  async function handleComplete() {
    if (!active) return;
    await forgeApi.completeFocus({
      sessionId: active.id,
      understanding,
      summary,
      markTaskDone: Boolean(active.taskId && markDone),
      quickCard:
        addCard && cardFront.trim() && cardBack.trim()
          ? { kind: "mistake", front: cardFront.trim(), back: cardBack.trim() }
          : undefined,
    });
    setClosing(false);
    setSummary("");
    setCardFront("");
    setCardBack("");
    setAddCard(false);
    await onRefresh();
    onNotify("本轮专注已收口并记入统计");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Card className="relative overflow-hidden border-teal-400/20 bg-gradient-to-b from-[#0f1d21] to-[#0a1114] p-6 sm:p-8 text-center">
        <div className="flex items-center justify-center gap-2">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: currentSubject?.color ?? "#2dd4bf" }}
          />
          <Badge tone={active?.status === "running" ? "teal" : active ? "amber" : "neutral"}>
            {active
              ? active.status === "running"
                ? `${currentSubject?.name ?? "专注"} · 心流进行中`
                : `${currentSubject?.name ?? "专注"} · 已暂停`
              : "准备开启新一轮专注"}
          </Badge>
        </div>

        <div className="my-6 font-mono-num text-6xl sm:text-7xl font-bold tracking-tight text-white">
          {formatStopwatch(elapsedSecs)}
        </div>

        <div className="mx-auto max-w-md space-y-1.5">
          <ProgressBar percent={progress} color={currentSubject?.color ?? "#2dd4bf"} />
          <div className="flex justify-between text-[11px] text-zinc-400 font-mono-num">
            <span>已投入 {Math.floor(elapsedSecs / 60)} 分钟</span>
            <span>目标 {active?.goalMinutes ?? goalMinutes} 分钟</span>
          </div>
        </div>

        {!active ? (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap justify-center gap-2">
              {data.subjects.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSubjectId(s.id)}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                    subjectId === s.id
                      ? "border-teal-400/50 bg-teal-400/15 text-white font-medium"
                      : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.name}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {[25, 45, 60, 90].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setGoalMinutes(m)}
                  className={`rounded-lg px-2.5 py-1 font-mono-num text-xs cursor-pointer ${
                    goalMinutes === m
                      ? "bg-white/15 text-white font-semibold"
                      : "bg-white/[0.04] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {m}m
                </button>
              ))}
              <select
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="h-8 max-w-[240px] rounded-lg border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-300"
              >
                <option value="">自由专注（不绑定任务）</option>
                {data.tasks
                  .filter((t) => !t.completed)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </div>

            <Button variant="primary" className="h-11 px-8 text-base" onClick={handleStart}>
              <Play className="size-4" /> 开始专注
            </Button>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="primary"
              className="h-10 px-6"
              onClick={async () => {
                if (active.status === "running") {
                  await forgeApi.pauseFocus(active.id);
                } else {
                  await forgeApi.resumeFocus(active.id);
                }
                await onRefresh();
              }}
            >
              {active.status === "running" ? (
                <>
                  <Pause className="size-4" /> 暂停
                </>
              ) : (
                <>
                  <Play className="size-4" /> 继续计时
                </>
              )}
            </Button>
            <Button variant="secondary" className="h-10 px-6" onClick={() => setClosing(true)}>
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
      </Card>

      {/* Inline Zero-Friction Closeout Panel */}
      {active && closing ? (
        <Card className="border-teal-400/30 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">结构化一键收口</h3>
            <span className="text-xs text-zinc-400">回答核心问题：这次是否真正学进去？</span>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs text-zinc-400">掌握与理解程度（1~5）</span>
            <div className="grid grid-cols-5 gap-2">
              {[
                [1, "没懂"],
                [2, "模糊"],
                [3, "能做题"],
                [4, "较扎实"],
                [5, "可独立讲清"],
              ].map(([score, label]) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => setUnderstanding(Number(score))}
                  className={`rounded-xl border py-2 text-xs cursor-pointer ${
                    understanding === score
                      ? "border-teal-400/60 bg-teal-400/20 text-teal-100 font-semibold"
                      : "border-white/10 bg-white/[0.03] text-zinc-400"
                  }`}
                >
                  {score} · {label}
                </button>
              ))}
            </div>
          </div>

          <input
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="一句话最小产出（例：理清了泰勒展开凑阶技巧，搞定 3 道大题）"
            className="w-full h-10 rounded-xl border border-white/10 bg-black/35 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/60 focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
            {active.taskId ? (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markDone}
                  onChange={(e) => setMarkDone(e.target.checked)}
                />
                同时标记关联任务为已完成
              </label>
            ) : null}
            <button
              type="button"
              onClick={() => setAddCard((v) => !v)}
              className="flex items-center gap-1 text-teal-300 hover:underline cursor-pointer"
            >
              <PlusCircle className="size-3.5" />
              {addCard ? "收起顺手沉淀错题/闪卡" : "顺手沉淀 1 张错题/闪卡（支持 LaTeX）"}
            </button>
          </div>

          {addCard ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <textarea
                rows={3}
                value={cardFront}
                onChange={(e) => setCardFront(e.target.value)}
                placeholder="正面题干 / 提问（支持 $x^2$）"
                className="rounded-xl border border-white/10 bg-black/40 p-2.5 text-xs text-zinc-100"
              />
              <textarea
                rows={3}
                value={cardBack}
                onChange={(e) => setCardBack(e.target.value)}
                placeholder="背面解析 / 避坑结论"
                className="rounded-xl border border-white/10 bg-black/40 p-2.5 text-xs text-zinc-100"
              />
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setClosing(false)}>
              取消
            </Button>
            <Button variant="primary" onClick={handleComplete}>
              <CheckCircle2 className="size-4" /> 确认收口
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
