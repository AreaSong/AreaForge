import { Activity, BookOpen, CheckCircle2, Clock, Flag, X } from "lucide-react";
import type { BootstrapPayload } from "../../types/domain";
import { Badge, Button } from "../common/Primitives";

interface StatusLightPopoverProps {
  open: boolean;
  data: BootstrapPayload;
  onClose: () => void;
  onNavigate: (path: string) => void;
}

export function StatusLightPopover({ open, data, onClose, onNavigate }: StatusLightPopoverProps) {
  if (!open) return null;

  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueTasks = data.tasks.filter((t) => !t.completed && t.plannedDate < todayStr);
  const activeStage = data.stages.find((s) => s.startDate <= todayStr && s.endDate >= todayStr) ?? data.stages[0];

  const rows = [
    {
      icon: Clock,
      label: "当前活动",
      value: data.activeFocus ? "专注计时中" : "空闲待启程",
      tone: data.activeFocus ? ("teal" as const) : ("neutral" as const),
      path: "/focus",
    },
    {
      icon: BookOpen,
      label: "到期复习",
      value: `${data.dueCardIds.length} 张待刷`,
      tone: data.dueCardIds.length > 0 ? ("amber" as const) : ("emerald" as const),
      path: "/knowledge/reviews",
    },
    {
      icon: Activity,
      label: "逾期欠账",
      value: `${overdueTasks.length} 项待处理`,
      tone: overdueTasks.length > 0 ? ("rose" as const) : ("emerald" as const),
      path: "/today",
    },
    {
      icon: Flag,
      label: "当前阶段",
      value: activeStage ? activeStage.name : "未设定阶段",
      tone: "sky" as const,
      path: "/roadmap/stages",
    },
    {
      icon: CheckCircle2,
      label: "今日闭环",
      value: data.todayReview ? "已完成晚间复盘" : "晚间复盘待收口",
      tone: data.todayReview ? ("emerald" as const) : ("indigo" as const),
      path: "/roadmap/reviews/daily",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-start p-3 pt-14 bg-black/35" onClick={onClose}>
      <div
        className="forge-glass w-full max-w-sm rounded-2xl p-4 shadow-2xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="af-eyebrow">实时状态灯</div>
            <h3 className="text-sm font-semibold text-white">今日 5 维学习状态</h3>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-1.5">
          {rows.map((r) => {
            const Icon = r.icon;
            return (
              <button
                key={r.label}
                type="button"
                onClick={() => {
                  onNavigate(r.path);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs hover:bg-white/[0.06] cursor-pointer"
              >
                <span className="flex items-center gap-2 text-zinc-300">
                  <Icon className="size-3.5 text-teal-300" />
                  {r.label}
                </span>
                <Badge tone={r.tone}>{r.value}</Badge>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
