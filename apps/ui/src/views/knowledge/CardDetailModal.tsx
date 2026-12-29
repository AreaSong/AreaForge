import { CalendarPlus, Clock, PauseCircle, PlayCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { LatexBlock } from "../../components/common/LatexBlock";
import { Badge, Button, Card } from "../../components/common/Primitives";
import type { CardReviewLog, KnowledgeCard, Subject, SyllabusNode } from "../../types/domain";
import { AttachmentListBar, AttachmentPreviewModal } from "./ResourcePreviewPanel";

const RATING_LABEL: Record<string, { label: string; tone: "rose" | "amber" | "teal" | "sky" }> = {
  again: { label: "重来", tone: "rose" },
  hard: { label: "困难", tone: "amber" },
  good: { label: "良好", tone: "teal" },
  easy: { label: "简单", tone: "sky" },
};

interface CardDetailModalProps {
  card: KnowledgeCard | null;
  subjects: Subject[];
  syllabusNodes: SyllabusNode[];
  serverBaseUrl: string;
  syncToken: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function CardDetailModal({
  card,
  subjects,
  syllabusNodes,
  serverBaseUrl,
  syncToken,
  onClose,
  onRefresh,
  onNotify,
}: CardDetailModalProps) {
  const [logs, setLogs] = useState<CardReviewLog[]>([]);
  const [previewRef, setPreviewRef] = useState<string | null>(null);

  useEffect(() => {
    if (!card) return;
    forgeApi.listCardReviews(card.id).then(setLogs).catch(() => setLogs([]));
  }, [card]);

  if (!card) return null;

  const subj = subjects.find((s) => s.id === card.subjectId);
  const node = syllabusNodes.find((n) => n.id === card.syllabusNodeId);
  const suspended = card.masteryState === "suspended";

  async function toggleSuspend() {
    if (!card) return;
    await forgeApi.upsertCard({
      id: card.id,
      workspaceId: card.workspaceId,
      subjectId: card.subjectId,
      syllabusNodeId: card.syllabusNodeId,
      kind: card.kind,
      front: card.front,
      back: card.back,
      errorTag: card.errorTag,
      masteryState: suspended ? "fuzzy" : "suspended",
      attachments: card.attachments,
    });
    await onRefresh();
    onNotify(suspended ? "已恢复该卡片的 FSRS 复习排期" : "已暂停该卡片排期（不会出现在今日到期队列）");
    onClose();
  }

  async function convertToTask() {
    if (!card) return;
    await forgeApi.upsertTask({
      workspaceId: card.workspaceId,
      subjectId: card.subjectId,
      syllabusNodeId: card.syllabusNodeId,
      title: `专项攻克：${card.front.slice(0, 40)}`,
      plannedDate: new Date().toISOString().slice(0, 10),
      priority: 3,
      estimatedMinutes: 30,
    });
    await onRefresh();
    onNotify("已将该难点卡片一键转为今日 30 分钟正式学习任务");
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <Card
          className="w-full max-w-2xl max-h-[85vh] overflow-y-auto border-teal-400/25 bg-[#0d1217] p-5 space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={card.kind === "mistake" ? "rose" : "teal"}>
                {card.kind === "mistake" ? "错题详情" : "知识闪卡详情"}
              </Badge>
              {subj ? <Badge tone="neutral">{subj.name}</Badge> : null}
              {node ? <Badge tone="sky">{node.title}</Badge> : null}
              {suspended ? <Badge tone="amber">已暂停排期</Badge> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] text-zinc-500">正面题干 / 问题</div>
            <LatexBlock text={card.front} className="text-sm text-white" />
            <div className="rounded-xl border border-white/[0.08] bg-black/35 p-3">
              <div className="text-[11px] text-teal-300 mb-1">背面解析与结论</div>
              <LatexBlock text={card.back} className="text-xs text-zinc-200" />
            </div>
          </div>

          <AttachmentListBar attachments={card.attachments} onPreview={setPreviewRef} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="forge-tile rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-500">FSRS 稳定度</div>
              <div className="font-mono-num text-sm font-semibold text-teal-300">{card.stability.toFixed(1)} 天</div>
            </div>
            <div className="forge-tile rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-500">已复习 / 遗忘</div>
              <div className="font-mono-num text-sm font-semibold text-white">
                {card.reps} / {card.lapses}
              </div>
            </div>
            <div className="forge-tile rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-500">专项练习次数</div>
              <div className="font-mono-num text-sm font-semibold text-sky-300">{card.practiceCount} 次</div>
            </div>
            <div className="forge-tile rounded-xl p-2.5">
              <div className="text-[10px] text-zinc-500">下次到期</div>
              <div className="font-mono-num text-xs text-amber-200">{card.dueAt.slice(0, 10)}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void toggleSuspend()}>
              {suspended ? <PlayCircle className="size-3.5 text-emerald-300" /> : <PauseCircle className="size-3.5 text-amber-300" />}
              {suspended ? "恢复复习排期" : "暂停复习排期"}
            </Button>
            <Button variant="primary" size="sm" onClick={() => void convertToTask()}>
              <CalendarPlus className="size-3.5" /> 难卡转今日正式任务
            </Button>
          </div>

          <div className="space-y-2 border-t border-white/[0.08] pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <Clock className="size-3.5 text-teal-300" /> FSRS 历史评分流水 ({logs.length})
            </div>
            {logs.length === 0 ? (
              <p className="text-[11px] text-zinc-500">暂无历史间隔复习评分记录。</p>
            ) : (
              <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                {logs.map((log) => {
                  const meta = RATING_LABEL[log.rating] ?? { label: log.rating, tone: "teal" as const };
                  return (
                    <div
                      key={log.id}
                      className="flex items-center justify-between rounded-lg bg-white/[0.02] px-2.5 py-1.5 text-[11px]"
                    >
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="font-mono-num text-zinc-400">耗时 {(log.durationMs / 1000).toFixed(1)}s</span>
                      <span className="font-mono-num text-zinc-500">{log.reviewedAt.slice(0, 16).replace("T", " ")}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>
      <AttachmentPreviewModal
        rawRef={previewRef}
        serverBaseUrl={serverBaseUrl}
        token={syncToken}
        onClose={() => setPreviewRef(null)}
      />
    </>
  );
}
