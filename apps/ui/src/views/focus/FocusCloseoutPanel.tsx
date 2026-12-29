import { CheckCircle2, PlusCircle } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Button, Card } from "../../components/common/Primitives";
import type { FocusSession } from "../../types/domain";

interface FocusCloseoutPanelProps {
  active: FocusSession;
  elapsedSecs: number;
  initialSummary?: string;
  onDone: () => Promise<void>;
  onCancel: () => void;
  onNotify: (msg: string) => void;
}

export function FocusCloseoutPanel({
  active,
  elapsedSecs,
  initialSummary = "",
  onDone,
  onCancel,
  onNotify,
}: FocusCloseoutPanelProps) {
  const actualMins = Math.max(1, Math.round(elapsedSecs / 60));
  const [understanding, setUnderstanding] = useState(4);
  const [effectiveMins, setEffectiveMins] = useState(actualMins);
  const [summary, setSummary] = useState(initialSummary);
  const [markDone, setMarkDone] = useState(true);
  const [addCard, setAddCard] = useState(false);
  const [cardKind, setCardKind] = useState<"mistake" | "flashcard">("mistake");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");

  async function handleConfirm() {
    await forgeApi.completeFocus({
      sessionId: active.id,
      understanding,
      effectiveMinutes: effectiveMins,
      summary,
      markTaskDone: Boolean(active.taskId && markDone),
      quickCard:
        addCard && front.trim() && back.trim()
          ? { kind: cardKind, front: front.trim(), back: back.trim() }
          : undefined,
    });
    await onDone();
    onNotify("本轮专注已收口，有效时长与学习证据已入库");
  }

  return (
    <Card className="border-teal-400/35 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="af-eyebrow">学习收口 · 证据沉淀</div>
          <h3 className="text-base font-semibold text-white">区分「实际投入」与「有效学习」</h3>
        </div>
        <span className="font-mono-num text-xs text-zinc-400">实际计时 {actualMins} 分钟</span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span className="text-xs text-zinc-400">掌握与理解程度（1~5）</span>
          <div className="grid grid-cols-5 gap-1.5">
            {[
              [1, "没懂"],
              [2, "模糊"],
              [3, "能做"],
              [4, "扎实"],
              [5, "可讲清"],
            ].map(([score, label]) => (
              <button
                key={score}
                type="button"
                onClick={() => {
                  const s = Number(score);
                  setUnderstanding(s);
                  if (s <= 2) setEffectiveMins(Math.round(actualMins * 0.6));
                  else setEffectiveMins(actualMins);
                }}
                className={`rounded-lg border py-2 text-[11px] cursor-pointer ${
                  understanding === score
                    ? "border-teal-400/60 bg-teal-400/20 text-teal-100 font-semibold"
                    : "border-white/10 bg-white/[0.03] text-zinc-400"
                }`}
              >
                {score}·{label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-zinc-400">
            <span>扣除走神后的有效学习时长</span>
            <span className="font-mono-num text-teal-300">{effectiveMins} 分钟</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, actualMins)}
            value={Math.min(effectiveMins, Math.max(1, actualMins))}
            onChange={(e) => setEffectiveMins(Number(e.target.value))}
            className="w-full accent-teal-400"
          />
          <p className="text-[11px] text-zinc-500">
            如实剔除低效走神，路线页转化率才能准确暴露瓶颈。
          </p>
        </div>
      </div>

      <input
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        placeholder="一句话最小产出（例：彻底理清条件极值边界点判别，独立解完 4 道真题）"
        className="w-full h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/60 focus:outline-none"
      />

      <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
        {active.taskId ? (
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={markDone} onChange={(e) => setMarkDone(e.target.checked)} />
            标记关联任务已完成
          </label>
        ) : null}
        <button
          type="button"
          onClick={() => setAddCard((v) => !v)}
          className="inline-flex items-center gap-1 text-teal-300 hover:underline cursor-pointer"
        >
          <PlusCircle className="size-3.5" />
          {addCard ? "收起证据沉淀" : "顺手沉淀 1 张错题 / LaTeX 闪卡"}
        </button>
      </div>

      {addCard ? (
        <div className="space-y-2">
          <div className="flex gap-2">
            {(["mistake", "flashcard"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCardKind(k)}
                className={`rounded-lg px-2.5 py-1 text-xs cursor-pointer ${
                  cardKind === k ? "bg-teal-400/20 text-teal-200" : "bg-white/5 text-zinc-400"
                }`}
              >
                {k === "mistake" ? "错题证据" : "概念闪卡"}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <textarea
              rows={3}
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="正面题干 / 提问（支持 $LaTeX$）"
              className="rounded-xl border border-white/10 bg-black/40 p-2.5 text-xs text-zinc-100"
            />
            <textarea
              rows={3}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="背面解析 / 避坑结论"
              className="rounded-xl border border-white/10 bg-black/40 p-2.5 text-xs text-zinc-100"
            />
          </div>
        </div>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          返回计时
        </Button>
        <Button variant="primary" onClick={() => void handleConfirm()}>
          <CheckCircle2 className="size-4" /> 确认收口并记录证据
        </Button>
      </div>
    </Card>
  );
}
