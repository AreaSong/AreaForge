import { ArrowRight } from "lucide-react";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";
import { AllocationBoard, StagesTrendView } from "./AllocationAndStages";
import { EveningReviewView, PeriodReviewsView } from "./ReviewsWorkstation";

interface RoadmapHubProps {
  route: string;
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onNotify: (msg: string) => void;
}

export function RoadmapHub({
  route,
  data,
  insights,
  onRefresh,
  onNavigate,
  onNotify,
}: RoadmapHubProps) {
  if (route === "/roadmap/allocation") {
    return <AllocationBoard data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/roadmap/stages") {
    return <StagesTrendView data={data} insights={insights} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/roadmap/reviews") {
    return <PeriodReviewsView data={data} insights={insights} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/roadmap/reviews/daily") {
    return <EveningReviewView data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }

  const totalNodes = Math.max(1, data.syllabusNodes.length);
  const countStatus = (s: string) => data.syllabusNodes.filter((n) => n.status === s).length;
  const segments = [
    { label: "已验证", count: countStatus("verified"), color: "#34d399" },
    { label: "已覆盖", count: countStatus("covered"), color: "#38bdf8" },
    { label: "学习中", count: countStatus("learning"), color: "#fbbf24" },
    { label: "未开始", count: countStatus("unstarted"), color: "#52525b" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ROADMAP STRATEGY · 长期路线总览"
        title="阶段里程碑甘特轴与科目投入转化率矩阵"
        subtitle="对照各科周预算、实际投入与有效专注转化率，防止虚假努力和偏科失衡。"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => onNavigate("/roadmap/allocation")}>
              7 天排课看板
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate("/roadmap/reviews/daily")}>
              晚间复盘收口
            </Button>
          </>
        }
      />

      {/* Long-Term Stage Milestone Gantt Timeline */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">长期阶段与里程碑时间轴</h3>
          <button
            type="button"
            onClick={() => onNavigate("/roadmap/stages")}
            className="inline-flex items-center gap-1 text-xs text-teal-300 hover:underline cursor-pointer"
          >
            管理阶段与趋势 <ArrowRight className="size-3" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {data.stages.map((st, idx) => (
            <div
              key={st.id}
              className={`forge-tile rounded-xl p-3.5 space-y-2 ${
                idx === 0 ? "border-teal-400/40 bg-teal-400/[0.06]" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{st.name}</span>
                <Badge tone={idx === 0 ? "teal" : "neutral"}>
                  {idx === 0 ? "▲ 今日所在" : `目标 ${st.targetHours}h`}
                </Badge>
              </div>
              <div className="font-mono-num text-[11px] text-zinc-400">
                {st.startDate} → {st.endDate}
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">{st.milestoneGoal}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Syllabus Stacked Coverage Matrix */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">考纲全景复习覆盖与掌握叠层</h3>
          <div className="flex flex-wrap gap-3 text-[11px] text-zinc-400">
            {segments.map((s) => (
              <span key={s.label} className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label} {s.count}
              </span>
            ))}
          </div>
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
          {segments.map((s) => (
            <div
              key={s.label}
              style={{
                width: `${(s.count / totalNodes) * 100}%`,
                backgroundColor: s.color,
              }}
            />
          ))}
        </div>
      </Card>

      {/* Subject Budget vs Actual vs Effective Conversion Table */}
      <Card className="space-y-3 overflow-x-auto">
        <div className="flex items-center justify-between">
          <div>
            <div className="af-eyebrow">BUDGET VS EFFECTIVE CONVERSION</div>
            <h3 className="text-sm font-semibold text-white">科目周计划预算 vs 实际投入转化对照表</h3>
          </div>
          <Badge tone="teal">有效专注 ÷ 实际投入 = 转化率</Badge>
        </div>

        <table className="w-full min-w-[600px] text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[11px] text-zinc-400">
              <th className="py-2 pr-3 font-medium">科目 / 分组</th>
              <th className="py-2 px-2 font-medium text-right">周预算</th>
              <th className="py-2 px-2 font-medium text-right">近7日实际</th>
              <th className="py-2 px-2 font-medium text-right">近7日有效</th>
              <th className="py-2 px-2 font-medium text-right">投入转化率</th>
              <th className="py-2 px-2 font-medium text-right">预算完成度</th>
              <th className="py-2 pl-2 font-medium text-right">推进状态</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {(insights?.subjectInsights ?? []).map((row) => {
              const budgetPct = Math.round((row.focusMinutes7d / Math.max(1, row.weeklyBudgetMinutes)) * 100);
              const good = row.conversionPercent >= 80 && budgetPct >= 40;
              return (
                <tr key={row.subjectId} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-2 font-medium text-zinc-100">
                      <span className="size-2 rounded-full" style={{ backgroundColor: row.color }} />
                      {row.name}
                      {row.groupName ? (
                        <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-500">
                          {row.groupName}
                        </span>
                      ) : null}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-zinc-400">{row.weeklyBudgetMinutes}m</td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-zinc-200">{row.focusMinutes7d}m</td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-teal-300">{row.effectiveMinutes7d}m</td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-white">{row.conversionPercent}%</td>
                  <td className="py-2.5 px-2 text-right font-mono-num text-zinc-300">{budgetPct}%</td>
                  <td className="py-2.5 pl-2 text-right">
                    <Badge tone={good ? "emerald" : budgetPct < 20 ? "rose" : "amber"}>
                      {good ? "高效转化" : budgetPct < 20 ? "需补投入" : "持续推进"}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
