import { AlertTriangle, ArrowRight, TrendingUp } from "lucide-react";
import { Badge, Button, Card, KpiTile, PageHeader, ProgressBar } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";
import { RetestsWorkstation } from "./RetestsWorkstation";
import { SimulationsWorkstation } from "./SimulationsWorkstation";

interface TestHubProps {
  route: string;
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onStartTimedExam: (mins: number, title: string) => void;
  onNotify: (msg: string) => void;
}

export function TestHub({ route, data, insights, onRefresh, onNavigate, onStartTimedExam, onNotify }: TestHubProps) {
  if (route === "/test/retests") {
    return <RetestsWorkstation data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/test/simulations") {
    return (
      <SimulationsWorkstation
        data={data}
        onRefresh={onRefresh}
        onStartTimedExam={onStartTimedExam}
        onNotify={onNotify}
      />
    );
  }

  const avgExam =
    data.exams.length > 0
      ? Math.round(data.exams.reduce((a, b) => a + b.totalScore, 0) / data.exams.length)
      : 0;
  const totalLost = (insights?.lossReasons ?? []).reduce((a, b) => a + b.totalLost, 0);
  const pendingRetests = data.retests.filter((r) => r.status === "pending").length;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="TESTING DUAL-ENGINE · 检验中心"
        title="专项复测与模拟考试双证据面板"
        subtitle="专项复测验证知识点是否稳定掌握，模拟考试验证整体实战能力；两条证据独立追溯，互不替代。"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => onNavigate("/test/retests")}>
              专项复测 ({pendingRetests})
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate("/test/simulations")}>
              录入模拟考
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiTile label="模考场次" value={data.exams.length} unit="场" />
        <KpiTile label="模考平均分" value={avgExam} unit="分" tone="text-teal-300" />
        <KpiTile label="复测通过率" value={insights?.retestPassRate ?? 0} unit="%" tone="text-emerald-300" />
        <KpiTile label="待办检验队列" value={pendingRetests} unit="项" tone="text-amber-300" />
        <KpiTile label="累计归因失分" value={Math.round(totalLost)} unit="分" tone="text-rose-300" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Trajectory vs Target Line */}
        <Card className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <TrendingUp className="size-4 text-teal-300" /> 模考得分轨迹与目标线
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("/test/simulations")}
              className="inline-flex items-center gap-1 text-xs text-teal-300 hover:underline cursor-pointer"
            >
              进入模考闭环 <ArrowRight className="size-3" />
            </button>
          </div>
          <ExamTrajectorySvg exams={data.exams} />
        </Card>

        {/* Loss Reason Distribution */}
        <Card className="lg:col-span-5 space-y-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <AlertTriangle className="size-4 text-rose-300" /> 失分原因结构分布
          </h3>
          <div className="space-y-2.5">
            {(insights?.lossReasons ?? []).map((r) => (
              <div key={r.category} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-200">{r.category}</span>
                  <span className="font-mono-num text-rose-300">
                    -{r.totalLost} 分（{r.count} 次）
                  </span>
                </div>
                <ProgressBar percent={Math.round((r.totalLost / Math.max(1, totalLost)) * 100)} color="#fb7185" />
              </div>
            ))}
            {(insights?.lossReasons?.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">完成模考第 2 步失分归因后自动聚合结构分布。</p>
            ) : null}
          </div>
        </Card>
      </div>

      {/* Weak Nodes Ranking */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">薄弱模块失分排行榜 Top 5</h3>
          <Badge tone="rose">优先安排专项复测</Badge>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {(insights?.weakNodes ?? []).map((n) => (
            <div key={n.nodeId} className="forge-tile rounded-xl p-3 space-y-1.5">
              <div className="text-xs font-medium text-white truncate">{n.title}</div>
              <div className="flex justify-between font-mono-num text-[11px] text-zinc-400">
                <span>掌握 {n.masteryScore}%</span>
                <span className="text-rose-300">失分 {n.lossHits} 次</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function ExamTrajectorySvg({ exams }: { exams: BootstrapPayload["exams"] }) {
  if (exams.length === 0) {
    return <p className="py-10 text-center text-xs text-zinc-500">暂无模考记录。</p>;
  }
  const w = 480;
  const h = 135;
  const targetRatio = (exams[exams.length - 1]?.targetScore ?? 380) / Math.max(1, exams[exams.length - 1]?.fullScore ?? 500);
  const targetY = h - 18 - targetRatio * (h - 36);
  const pts = exams.map((e, i) => {
    const x = exams.length === 1 ? w / 2 : 28 + (i / (exams.length - 1)) * (w - 56);
    const ratio = Math.max(0, Math.min(1, e.totalScore / Math.max(1, e.fullScore)));
    const y = h - 18 - ratio * (h - 36);
    return { x, y, score: e.totalScore, date: e.examDate.slice(5) };
  });
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/30 p-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-36 w-full">
        <line x1={16} y1={targetY} x2={w - 16} y2={targetY} stroke="#fbbf24" strokeDasharray="4 4" strokeWidth="1.2" />
        <text x={20} y={Math.max(12, targetY - 5)} textAnchor="start" fill="#fbbf24" fontSize="9.5">
          目标线
        </text>
        <path d={d} fill="none" stroke="#2dd4bf" strokeWidth="2.5" strokeLinecap="round" />
        {pts.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#080b0f" stroke="#2dd4bf" strokeWidth="2" />
            <text x={p.x} y={Math.max(12, p.y - 8)} textAnchor="middle" fill="#f4f4f5" fontSize="10">
              {p.score}
            </text>
            <text x={p.x} y={h - 4} textAnchor="middle" fill="#71717a" fontSize="9">
              {p.date}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
