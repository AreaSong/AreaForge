import { ArrowLeft, CalendarPlus, CheckCircle2, Eye, PauseCircle, RotateCcw, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LatexBlock } from "../components/common/LatexBlock";
import { Badge, Button, Card, ProgressBar } from "../components/common/Primitives";
import type { KnowledgeCard, ReviewRating, Subject } from "../types/domain";
import { AttachmentListBar, AttachmentPreviewModal } from "./knowledge/ResourcePreviewPanel";

interface VaultReviewerProps {
  cards: KnowledgeCard[];
  allCards?: KnowledgeCard[];
  subjects: Subject[];
  serverBaseUrl: string;
  syncToken?: string;
  onRate: (cardId: string, rating: ReviewRating, durationMs: number) => Promise<void>;
  onUndoSnapshot?: (card: KnowledgeCard) => Promise<void>;
  onSuspendCard?: (card: KnowledgeCard) => Promise<void>;
  onConvertToTask?: (card: KnowledgeCard) => Promise<void>;
  onClose: () => void;
}

const RATINGS: Array<{ rating: ReviewRating; label: string; key: string; hint: string; cls: string }> = [
  { rating: "again", label: "重来", key: "1", hint: "完全忘了", cls: "border-rose-400/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25" },
  { rating: "hard", label: "困难", key: "2", hint: "勉强想起", cls: "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25" },
  { rating: "good", label: "良好", key: "3", hint: "正常回忆", cls: "border-teal-400/35 bg-teal-500/15 text-teal-200 hover:bg-teal-500/25" },
  { rating: "easy", label: "简单", key: "4", hint: "秒答掌握", cls: "border-sky-400/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25" },
];

export function VaultReviewer({
  cards,
  allCards,
  subjects,
  serverBaseUrl,
  syncToken,
  onRate,
  onUndoSnapshot,
  onSuspendCard,
  onConvertToTask,
  onClose,
}: VaultReviewerProps) {
  // 锁定本轮复习队列 ID 列表，防止每次评分后 onRefresh() 导致队列前移跳题或撤销索引错位
  const [sessionIds] = useState<string[]>(() => cards.map((c) => c.id));
  const [snapshotMap, setSnapshotMap] = useState<Record<string, KnowledgeCard>>(() =>
    Object.fromEntries(cards.map((c) => [c.id, c])),
  );
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastRated, setLastRated] = useState<{ card: KnowledgeCard; prevIndex: number } | null>(null);
  const [previewRef, setPreviewRef] = useState<string | null>(null);
  const shownAtRef = useRef<number>(Date.now());

  const pool = allCards ?? cards;
  const currentId = sessionIds[index] ?? null;
  const current = currentId
    ? pool.find((c) => c.id === currentId) ?? snapshotMap[currentId] ?? null
    : null;
  const subj = current ? subjects.find((s) => s.id === current.subjectId) : null;
  const progress = sessionIds.length > 0 ? Math.round((index / sessionIds.length) * 100) : 100;

  async function submitRating(rating: ReviewRating) {
    if (!current || busy) return;
    setBusy(true);
    const snapshot = { ...current };
    const prevIndex = index;
    try {
      const durationMs = Math.max(500, Date.now() - shownAtRef.current);
      await onRate(current.id, rating, durationMs);
      setSnapshotMap((prev) => ({ ...prev, [snapshot.id]: snapshot }));
      setLastRated({ card: snapshot, prevIndex });
      setRevealed(false);
      setIndex((i) => i + 1);
      shownAtRef.current = Date.now();
    } finally {
      setBusy(false);
    }
  }

  async function handleUndoLast() {
    if (!lastRated || !onUndoSnapshot || busy) return;
    setBusy(true);
    try {
      await onUndoSnapshot(lastRated.card);
      setIndex(lastRated.prevIndex);
      setRevealed(true);
      setLastRated(null);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!current || busy) return;
      if (e.code === "Space" && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        const hit = RATINGS.find((r) => r.key === e.key);
        if (hit) void submitRating(hit.rating);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!current) {
    return (
      <Card className="mx-auto max-w-2xl py-10 text-center space-y-4 border-teal-400/25">
        <CheckCircle2 className="mx-auto size-11 text-teal-400" />
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-white">本轮 FSRS 间隔复习已全部清空</h3>
          <p className="text-xs text-zinc-400">
            所有到期卡片的稳定度与下次复习间隔已按遗忘曲线自动更新。
          </p>
        </div>
        <div className="flex justify-center gap-2">
          {lastRated && onUndoSnapshot ? (
            <Button variant="secondary" onClick={() => void handleUndoLast()}>
              <Undo2 className="size-4 text-amber-300" /> 撤销上一题误评
            </Button>
          ) : null}
          <Button variant="primary" onClick={onClose}>
            返回知识库
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <ArrowLeft className="size-4" /> 返回列表
          </Button>
          {lastRated && onUndoSnapshot ? (
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void handleUndoLast()}>
              <Undo2 className="size-3.5 text-amber-300" /> 撤销/修正上一题评分
            </Button>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono-num">
          <span>
            {index + 1} / {sessionIds.length}
          </span>
          <Badge tone={current.kind === "mistake" ? "rose" : "teal"}>
            {current.kind === "mistake" ? "错题" : "闪卡"}
          </Badge>
          {subj ? <Badge tone="neutral">{subj.name}</Badge> : null}
        </div>
      </div>

      <ProgressBar percent={progress} />

      <Card className="min-h-[320px] flex flex-col justify-between gap-6 p-5 sm:p-7 border-teal-400/20">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
            <span>题目 / 正面回忆</span>
            <span className="font-mono-num">
              稳定度 {current.stability.toFixed(1)}d · 难度 {current.difficulty.toFixed(1)} · 已复 {current.reps} 次
            </span>
          </div>

          <LatexBlock text={current.front} className="text-base text-white" />

          <AttachmentListBar attachments={current.attachments} onPreview={setPreviewRef} />

          {revealed ? (
            <div className="mt-4 rounded-xl border border-teal-400/20 bg-teal-950/20 p-4 space-y-3">
              <div className="flex items-center justify-between text-[11px] text-teal-300">
                <span>解析与核心结论</span>
                {current.errorTag ? <Badge tone="amber">{current.errorTag}</Badge> : null}
              </div>
              <LatexBlock text={current.back} className="text-sm text-zinc-100" />
              <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-2.5">
                {onConvertToTask ? (
                  <Button variant="secondary" size="sm" onClick={() => void onConvertToTask(current)}>
                    <CalendarPlus className="size-3.5 text-teal-300" /> 难卡转今日任务
                  </Button>
                ) : null}
                {onSuspendCard ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await onSuspendCard(current);
                      setRevealed(false);
                      setIndex((i) => i + 1);
                    }}
                  >
                    <PauseCircle className="size-3.5 text-amber-300" /> 暂停该卡排期
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        {!revealed ? (
          <Button variant="primary" className="w-full h-11" onClick={() => setRevealed(true)}>
            <Eye className="size-4" /> 显示答案（Space）
          </Button>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {RATINGS.map((item) => (
              <button
                key={item.rating}
                type="button"
                disabled={busy}
                onClick={() => void submitRating(item.rating)}
                className={`rounded-xl border px-3 py-2.5 text-center transition-colors cursor-pointer disabled:opacity-50 ${item.cls}`}
              >
                <div className="text-sm font-semibold">
                  {item.label} <span className="font-mono-num text-[10px] opacity-70">[{item.key}]</span>
                </div>
                <div className="text-[11px] opacity-80">{item.hint}</div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-500">
        <RotateCcw className="size-3" /> 快捷键：Space 翻面，数字键 1 / 2 / 3 / 4 快速评分
      </div>

      <AttachmentPreviewModal
        rawRef={previewRef}
        serverBaseUrl={serverBaseUrl}
        token={syncToken}
        onClose={() => setPreviewRef(null)}
      />
    </div>
  );
}
