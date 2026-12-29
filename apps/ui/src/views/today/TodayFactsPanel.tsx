import { Moon, RotateCcw, Zap } from "lucide-react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, KpiTile, ProgressBar } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";
import { formatMinutesBrief } from "../../utils/format";

interface TodayFactsPanelProps {
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  selectedDate: string;
  onNavigate: (path: string) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function TodayFactsPanel({
  data,
  insights,
  selectedDate,
  onNavigate,
  onRefresh,
  onNotify,
}: TodayFactsPanelProps) {
  const dayTasks = data.tasks.filter((t) => t.plannedDate === selectedDate);
  const doneTasks = dayTasks.filter((t) => t.completed).length;
  const hourly = insights?.hourlyMinutes ?? new Array(24).fill(0);
  const maxHour = Math.max(15, ...hourly);
  const stage = data.workspace.recoveryStage;

  async function setStage(next: number) {
    await forgeApi.setRecoveryStage(data.workspace.id, next);
    await onRefresh();
    onNotify(next === 0 ? "已退出恢复模式，回归常规目标" : `已切换至恢复第 ${next} 阶`);
  }

  return (
    <div className="space-y-4">
      {/* 今日学习闭环事实面板 */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="af-eyebrow">今日闭环事实</div>
            <h3 className="text-sm font-semibold text-white">投入与有效转化</h3>
          </div>
          <Badge tone={data.todayReview ? "emerald" : "indigo"}>
            {data.todayReview ? "复盘已完成" : "晚间待复盘"}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <KpiTile label="实际投入" value={data.todayFocusMinutes} unit="分" />
          <KpiTile
            label="有效学习"
            value={data.todayEffectiveMinutes}
            unit="分"
            tone="text-teal-300"
          />
          <KpiTile
            label="有效段数"
            value={insights?.todayValidSessions ?? 0}
            unit="段"
            tone="text-emerald-300"
          />
          <KpiTile
            label="低效补充"
            value={insights?.todayLowConversionSessions ?? 0}
            unit="次"
            tone="text-amber-300"
          />
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between text-zinc-400">
            <span>计划执行：{doneTasks} / {dayTasks.length} 项已完成</span>
            <span className="font-mono-num text-teal-300">
              目标 {formatMinutesBrief(data.workspace.dailyGoalMinutes)}
            </span>
          </div>
          <ProgressBar
            percent={Math.round(
              (data.todayEffectiveMinutes / Math.max(1, data.workspace.dailyGoalMinutes)) * 100,
            )}
          />
        </div>

        {/* 24-Hour Time Distribution */}
        <div className="space-y-2 border-t border-white/[0.06] pt-3">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>24 小时时段分布（00:00 ~ 23:00）</span>
            <span className="font-mono-num">单位：分</span>
          </div>
          <div className="grid grid-cols-24 items-end gap-0.5 h-16">
            {hourly.map((m, hr) => {
              const hPct = m > 0 ? Math.max(15, Math.round((m / maxHour) * 100)) : 8;
              return (
                <div
                  key={hr}
                  title={`${String(hr).padStart(2, "0")}:00 · ${m} 分钟`}
                  className="w-full rounded-t-sm"
                  style={{
                    height: `${hPct}%`,
                    backgroundColor: m > 0 ? "#2dd4bf" : "rgba(255,255,255,0.06)",
                  }}
                />
              );
            })}
          </div>
          <div className="flex justify-between font-mono-num text-[9px] text-zinc-600">
            <span>00h</span>
            <span>06h</span>
            <span>12h</span>
            <span>18h</span>
            <span>23h</span>
          </div>
        </div>
      </Card>

      {/* Recovery Ladder Control */}
      <Card className={`space-y-3 ${stage > 0 ? "border-amber-400/35 bg-amber-950/15" : ""}`}>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
            <Zap className="size-3.5" /> 低能量恢复阶梯
          </span>
          <Badge tone={stage > 0 ? "amber" : "neutral"}>
            {stage > 0 ? `当前恢复第 ${stage} 阶` : "常规节奏"}
          </Badge>
        </div>
        <p className="text-[11px] text-zinc-400">
          状态滑坡时不硬扛全额目标：第 1 阶保底 30m、第 2 阶 60m、第 3 阶 120m 逐步拉回心流。
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            [0, "常规"],
            [1, "1阶·30m"],
            [2, "2阶·60m"],
            [3, "3阶·120m"],
          ].map(([lv, lbl]) => (
            <button
              key={lv}
              type="button"
              onClick={() => void setStage(Number(lv))}
              className={`rounded-lg border py-1.5 text-[11px] cursor-pointer ${
                stage === lv
                  ? "border-amber-400/50 bg-amber-400/20 text-amber-100 font-medium"
                  : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div className="flex gap-2 pt-1">
          <Button variant="secondary" size="sm" className="flex-1" onClick={() => onNavigate("/roadmap/reviews/daily")}>
            <Moon className="size-3.5 text-indigo-300" /> 晚间复盘收口
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onNavigate("/roadmap/allocation")}>
            <RotateCcw className="size-3.5" /> 7 天排课
          </Button>
        </div>
      </Card>
    </div>
  );
}
