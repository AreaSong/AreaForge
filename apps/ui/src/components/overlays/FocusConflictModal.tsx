import { AlertTriangle, ArrowRight, RefreshCw, X } from "lucide-react";
import { Badge, Button, Card } from "../common/Primitives";
import type { FocusSession, Subject } from "../../types/domain";
import { formatStopwatch } from "../../utils/format";

export interface PendingFocusRequest {
  subjectId: string;
  taskId: string | null;
  mins: number;
  label?: string;
}

interface FocusConflictModalProps {
  activeFocus: FocusSession | null;
  elapsedSecs: number;
  subjects: Subject[];
  pendingRequest: PendingFocusRequest | null;
  onClose: () => void;
  onGoCurrentFocus: () => void;
  onCancelAndSwitch: (req: PendingFocusRequest) => Promise<void>;
}

export function FocusConflictModal({
  activeFocus,
  elapsedSecs,
  subjects,
  pendingRequest,
  onClose,
  onGoCurrentFocus,
  onCancelAndSwitch,
}: FocusConflictModalProps) {
  if (!activeFocus || !pendingRequest) return null;

  const activeSubj = subjects.find((s) => s.id === activeFocus.subjectId);
  const nextSubj = subjects.find((s) => s.id === pendingRequest.subjectId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-md border-amber-400/35 bg-[#0f1419] p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-200">
            <AlertTriangle className="size-4 shrink-0" />
            <h3 className="text-sm font-bold text-white">检测到已有进行中的专注计时</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="forge-tile rounded-xl p-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-zinc-400">当前计时</span>
            <Badge tone={activeFocus.status === "running" ? "teal" : "amber"}>
              {activeFocus.status === "running" ? "计时中" : "已暂停"} · {formatStopwatch(elapsedSecs)}
            </Badge>
          </div>
          <div className="font-medium text-white">
            {activeSubj?.name ?? "当前科目"}（目标 {activeFocus.goalMinutes} 分钟）
          </div>
        </div>

        <div className="text-xs text-zinc-400">
          你正准备切换至：
          <strong className="text-teal-200 ml-1">
            {pendingRequest.label || nextSubj?.name || "新专注"} ({pendingRequest.mins} 分钟)
          </strong>
          。请选择处置方式，避免丢失已投入的学习记录：
        </div>

        <div className="flex flex-col gap-2">
          <Button variant="primary" size="md" onClick={onGoCurrentFocus}>
            <ArrowRight className="size-3.5" /> 前往专注台收口当前计时（推荐）
          </Button>
          <Button
            variant="danger"
            size="md"
            onClick={() => void onCancelAndSwitch(pendingRequest)}
          >
            <RefreshCw className="size-3.5" /> 放弃当前计时并立即开启新计时
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            留在当前页面继续原计时
          </Button>
        </div>
      </Card>
    </div>
  );
}
