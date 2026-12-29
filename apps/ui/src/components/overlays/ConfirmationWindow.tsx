import { Check, CheckSquare, Minus, RotateCcw, X, XCircle } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import type { BootstrapPayload } from "../../types/domain";
import { Badge, Button } from "../common/Primitives";

interface ConfirmationWindowProps {
  open: boolean;
  data: BootstrapPayload;
  onMinimize: () => void;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const SOURCE_LABEL: Record<string, string> = {
  exam_remedy: "模考补救",
  period_review: "周期审判",
  daily_review: "晚间复盘",
  retest: "复测回补",
  ai: "AI 草稿",
  manual: "手动草稿",
};

export function ConfirmationWindow({
  open,
  data,
  onMinimize,
  onClose,
  onRefresh,
  onNotify,
}: ConfirmationWindowProps) {
  const [tab, setTab] = useState<"pending" | "resolved">("pending");
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!open) return null;

  const pending = data.planDrafts.filter((d) => d.status === "pending");
  const resolved = data.planDrafts.filter((d) => d.status !== "pending");
  const list = tab === "pending" ? pending : resolved;

  async function handleResolve(id: string, action: "confirm" | "dismiss" | "reopen") {
    setBusyId(id);
    try {
      await forgeApi.resolvePlanDraft(id, action);
      await onRefresh();
      onNotify(
        action === "confirm"
          ? "已确认并转入正式学习计划"
          : action === "reopen"
            ? "已重新放回待确认队列"
            : "已忽略该建议草稿",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="forge-glass flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <CheckSquare className="size-4 text-amber-300" />
            <div>
              <h3 className="text-sm font-semibold text-white">统一确认中心</h3>
              <p className="text-[11px] text-zinc-400">
                AI、复盘与模考建议均先落入草稿箱，由你显式裁决后才写入正式计划。
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" title="最小化到底部 Dock" onClick={onMinimize}>
              <Minus className="size-4" />
            </Button>
            <Button variant="ghost" size="sm" title="关闭" onClick={onClose}>
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-white/[0.07] px-4 py-2">
          <button
            type="button"
            onClick={() => setTab("pending")}
            className={`rounded-lg px-3 py-1 text-xs cursor-pointer ${
              tab === "pending" ? "bg-amber-400/20 text-amber-200 font-medium" : "text-zinc-400"
            }`}
          >
            待确认 ({pending.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("resolved")}
            className={`rounded-lg px-3 py-1 text-xs cursor-pointer ${
              tab === "resolved" ? "bg-white/15 text-white font-medium" : "text-zinc-400"
            }`}
          >
            已处理 ({resolved.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {list.map((item) => {
            const subj = data.subjects.find((s) => s.id === item.subjectId);
            return (
              <div key={item.id} className="forge-tile rounded-xl p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="amber">{SOURCE_LABEL[item.source] ?? item.source}</Badge>
                    {subj ? <Badge tone="neutral">{subj.name}</Badge> : null}
                    <span className="font-mono-num text-[11px] text-zinc-500">
                      预计 {item.estimatedMinutes}m {item.suggestedDate ? `· ${item.suggestedDate}` : ""}
                    </span>
                  </div>
                  {item.status !== "pending" ? (
                    <Badge tone={item.status === "confirmed" ? "emerald" : "neutral"}>
                      {item.status === "confirmed" ? "已转正式任务" : "已忽略"}
                    </Badge>
                  ) : null}
                </div>

                <div className="text-sm font-medium text-white">{item.title}</div>
                {item.rationale ? <p className="text-xs text-zinc-400">{item.rationale}</p> : null}

                {item.status === "pending" ? (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void handleResolve(item.id, "dismiss")}
                    >
                      <XCircle className="size-3.5" /> 忽略
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void handleResolve(item.id, "confirm")}
                    >
                      <Check className="size-3.5" /> 确认并转入正式任务
                    </Button>
                  </div>
                ) : item.status === "dismissed" ? (
                  <div className="flex items-center justify-end pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void handleResolve(item.id, "reopen")}
                    >
                      <RotateCcw className="size-3.5 text-amber-300" /> 重新放回待确认
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
          {list.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              {tab === "pending" ? "当前没有待裁决项，所有计划均处于受控状态。" : "暂无已处理历史。"}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
