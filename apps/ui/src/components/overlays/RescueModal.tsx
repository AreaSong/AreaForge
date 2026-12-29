import { Flame, ShieldAlert, Sparkles, X, Zap } from "lucide-react";
import { forgeApi } from "../../bridge/transport";
import type { BootstrapPayload } from "../../types/domain";
import { Badge, Button } from "../common/Primitives";

interface RescueModalProps {
  open: boolean;
  data: BootstrapPayload;
  onClose: () => void;
  onStartFiveMin: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onNotify: (msg: string) => void;
}

export function RescueModal({
  open,
  data,
  onClose,
  onStartFiveMin,
  onRefresh,
  onNavigate,
  onNotify,
}: RescueModalProps) {
  if (!open) return null;

  const pinned = data.motivations.filter((m) => m.pinned);
  const quotes = pinned.length > 0 ? pinned : data.motivations;

  async function handleSwitchRecovery() {
    await forgeApi.setRecoveryStage(data.workspace.id, 1);
    const firstSubj = data.subjects[0]?.id;
    if (firstSubj) {
      await forgeApi.upsertTask({
        workspaceId: data.workspace.id,
        subjectId: firstSubj,
        title: "恢复第 1 阶最小行动：只看懂 1 道错题或写下 3 行公式",
        priority: 3,
        estimatedMinutes: 15,
      });
    }
    await onRefresh();
    onClose();
    onNavigate("/today");
    onNotify("已切入「恢复第 1 阶」并生成 15 分钟保底最小任务");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="forge-glass w-full max-w-xl rounded-2xl border-amber-400/30 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <Badge tone="amber">
              <ShieldAlert className="size-3" /> 低能量心理防滑坡救援
            </Badge>
            <h3 className="text-lg font-bold text-white">现在不需要赢下整天，先保住节奏</h3>
            <p className="text-xs text-zinc-400">
              从你封存的个人动机保险箱中调取锚点，并立刻用最小阻力动作接管当前状态。
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {quotes.slice(0, 3).map((item) => (
            <div key={item.id} className="forge-tile rounded-xl p-3 space-y-1 border-amber-400/15">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-200">
                <Sparkles className="size-3" /> {item.title}
              </div>
              <p className="text-xs leading-relaxed text-zinc-200">{item.content}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
          <Button variant="secondary" onClick={onClose}>
            继续当前任务
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              onClose();
              await onStartFiveMin();
            }}
          >
            <Flame className="size-4" /> 启动 5 分钟保底
          </Button>
          <Button variant="danger" onClick={() => void handleSwitchRecovery()}>
            <Zap className="size-3.5" /> 切换至最小任务
          </Button>
        </div>
      </div>
    </div>
  );
}
