import { AlertTriangle, ArrowRight, GitBranch } from "lucide-react";
import { Badge, Button, Card, KpiTile, PageHeader, ProgressBar } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";

interface KnowledgeOverviewProps {
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  onNavigate: (path: string) => void;
}

export function KnowledgeOverview({ data, insights, onNavigate }: KnowledgeOverviewProps) {
  const eb = insights?.ebbinghaus ?? { overdue: 0, d1_2: 0, d3_7: 0, d8_14: 0, d15_30: 0, stable_30p: 0 };
  const totalCards = Math.max(1, data.cards.length);
  const buckets = [
    { label: "已逾期", count: eb.overdue, cls: "border-rose-400/35 bg-rose-500/12 text-rose-200", bar: "#fb7185" },
    { label: "1-2 天", count: eb.d1_2, cls: "border-amber-400/35 bg-amber-500/12 text-amber-200", bar: "#fbbf24" },
    { label: "3-7 天", count: eb.d3_7, cls: "border-sky-400/35 bg-sky-500/12 text-sky-200", bar: "#38bdf8" },
    { label: "8-14 天", count: eb.d8_14, cls: "border-indigo-400/35 bg-indigo-500/12 text-indigo-200", bar: "#818cf8" },
    { label: "15-30 天", count: eb.d15_30, cls: "border-cyan-400/35 bg-cyan-500/12 text-cyan-200", bar: "#22d3ee" },
    { label: "稳固(>30d)", count: eb.stable_30p, cls: "border-emerald-400/35 bg-emerald-500/12 text-emerald-200", bar: "#34d399" },
  ];

  const radar = insights?.radar ?? { coverage: 60, proficiency: 65, retention: 55, verification: 50, depth: 55 };
  const weakNodes = insights?.weakNodes ?? [];
  const avgMastery =
    data.syllabusNodes.length > 0
      ? Math.round(data.syllabusNodes.reduce((s, n) => s + n.masteryScore, 0) / data.syllabusNodes.length)
      : 0;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="KNOWLEDGE EVIDENCE · 知识证据中枢"
        title="知识资产、艾宾浩斯留存与 5 维能力盘点"
        subtitle="以复习留存与复测证据衡量真实掌握，不以刷课时长冒充掌握度。"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => onNavigate("/knowledge/canvas")}>
              <GitBranch className="size-3.5 text-teal-300" /> 打开关联图谱
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate("/knowledge/reviews")}>
              进入统一复习 ({data.dueCardIds.length})
            </Button>
          </>
        }
      />

      {/* 5 Core KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiTile
          label="知识资产"
          value={data.cards.length}
          unit="张"
          hint={`闪卡 ${data.cards.filter((c) => c.kind === "flashcard").length} · 错题 ${data.cards.filter((c) => c.kind === "mistake").length}`}
        />
        <KpiTile
          label="今日待复习"
          value={data.dueCardIds.length}
          unit="张"
          tone={data.dueCardIds.length > 0 ? "text-amber-300" : "text-emerald-300"}
          hint="FSRS 间隔到期"
        />
        <KpiTile label="综合掌握率" value={avgMastery} unit="%" tone="text-teal-300" hint={`${data.syllabusNodes.length} 个考纲节点`} />
        <KpiTile label="独立考点" value={data.knowledgePoints.length} unit="个" hint={`资料笔记 ${data.resources.length} 篇`} />
        <KpiTile
          label="记忆稳固率"
          value={radar.retention}
          unit="%"
          tone="text-emerald-300"
          hint={`成熟卡 ${insights?.matureCards ?? 0} 张`}
        />
      </div>

      {/* 6-Color Ebbinghaus Buckets */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="af-eyebrow">EBBINGHAUS RETENTION BUCKETS</div>
            <h3 className="text-sm font-semibold text-white">艾宾浩斯复习留存周期分布</h3>
          </div>
          <Badge tone={eb.overdue > 0 ? "rose" : "emerald"}>
            {eb.overdue > 0 ? `有 ${eb.overdue} 张已过遗忘临界点，建议优先清空` : "遗忘曲线节奏健康"}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {buckets.map((b) => {
            const pct = Math.round((b.count / totalCards) * 100);
            return (
              <div key={b.label} className={`rounded-xl border p-3 space-y-2 ${b.cls}`}>
                <div className="flex items-center justify-between text-[11px]">
                  <span>{b.label}</span>
                  <span className="font-mono-num opacity-80">{pct}%</span>
                </div>
                <div className="font-mono-num text-2xl font-bold">{b.count}</div>
                <ProgressBar percent={pct} color={b.bar} />
              </div>
            );
          })}
        </div>
      </Card>

      {/* Subject Mastery + 5D Radar + Weak Top 5 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4 space-y-3">
          <h3 className="text-sm font-semibold text-white">7 科目掌握度横向对比</h3>
          <div className="space-y-2.5">
            {(insights?.subjectInsights ?? []).map((s) => (
              <div key={s.subjectId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-zinc-200">
                    <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.name}
                  </span>
                  <span className="font-mono-num text-[11px] text-zinc-400">
                    {s.masteryPercent}% · {s.totalCards} 卡
                  </span>
                </div>
                <ProgressBar percent={s.masteryPercent} color={s.color} />
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-4 flex flex-col items-center justify-between gap-2">
          <div className="w-full">
            <div className="af-eyebrow">5D CAPABILITY RADAR</div>
            <h3 className="text-sm font-semibold text-white">五维知识能力雷达</h3>
          </div>
          <RadarSvg radar={radar} />
          <div className="grid w-full grid-cols-5 gap-1 text-center font-mono-num text-[10px] text-zinc-400">
            <span>覆盖 {radar.coverage}%</span>
            <span>熟练 {radar.proficiency}%</span>
            <span>留存 {radar.retention}%</span>
            <span>复测 {radar.verification}%</span>
            <span>深度 {radar.depth}%</span>
          </div>
        </Card>

        <Card className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <AlertTriangle className="size-4 text-rose-300" /> 高频薄弱考点 Top 5
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("/test/retests")}
              className="inline-flex items-center gap-1 text-[11px] text-teal-300 hover:underline cursor-pointer"
            >
              安排复测 <ArrowRight className="size-3" />
            </button>
          </div>
          <div className="space-y-2">
            {weakNodes.map((n) => (
              <div key={n.nodeId} className="forge-tile rounded-xl p-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-zinc-100">{n.title}</span>
                  <Badge tone="rose">{n.masteryScore}%</Badge>
                </div>
                <div className="text-[11px] text-zinc-500">
                  错题 {n.mistakeCount} 道 · 模考失分 {n.lossHits} 次
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function RadarSvg({ radar }: { radar: InsightsSummary["radar"] }) {
  const vals = [radar.coverage, radar.proficiency, radar.retention, radar.verification, radar.depth];
  const labels = ["覆盖率", "熟练度", "留存率", "复测率", "深度"];
  const cx = 110;
  const cy = 100;
  const rMax = 68;

  const pointAt = (idx: number, pct: number) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / 5;
    const r = (Math.max(10, Math.min(100, pct)) / 100) * rMax;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  };

  const poly = vals.map((v, i) => pointAt(i, v).join(",")).join(" ");

  return (
    <svg viewBox="0 0 220 200" className="h-44 w-full max-w-[240px]">
      {[25, 50, 75, 100].map((ring) => (
        <polygon
          key={ring}
          points={[0, 1, 2, 3, 4].map((i) => pointAt(i, ring).join(",")).join(" ")}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1"
        />
      ))}
      <polygon points={poly} fill="rgba(45,212,191,0.22)" stroke="#2dd4bf" strokeWidth="2" />
      {labels.map((lbl, i) => {
        const [x, y] = pointAt(i, 122);
        return (
          <text key={lbl} x={x} y={y} textAnchor="middle" fill="#a1a1aa" fontSize="10">
            {lbl}
          </text>
        );
      })}
    </svg>
  );
}
