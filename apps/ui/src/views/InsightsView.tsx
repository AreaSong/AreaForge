import { AlertTriangle, Award, Flame, Plus, TrendingUp } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../bridge/transport";
import { Badge, Button, Card, ProgressBar } from "../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../types/domain";
import { formatMinutesBrief } from "../utils/format";

interface InsightsViewProps {
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function InsightsView({ data, insights, onRefresh, onNotify }: InsightsViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [totalScore, setTotalScore] = useState("355");
  const [fullScore, setFullScore] = useState("500");
  const [notes, setNotes] = useState("");
  const [weakNodeId, setWeakNodeId] = useState("");

  async function handleAddExam(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await forgeApi.createExam({
      workspaceId: data.workspace.id,
      title: title.trim(),
      examDate,
      totalScore: Number(totalScore) || 0,
      fullScore: Number(fullScore) || 500,
      subjectScores: [],
      weakNodeIds: weakNodeId ? [weakNodeId] : [],
      notes: notes.trim() || undefined,
    });
    setTitle("");
    setNotes("");
    setWeakNodeId("");
    setFormOpen(false);
    await onRefresh();
    onNotify("已录入模考记录并更新薄弱点统计");
  }

  const dailyHeat = insights?.dailyHeat ?? [];
  const maxDayMins = Math.max(60, ...dailyHeat.map((d) => d.minutes));
  const examPoints = data.exams.slice(-8);

  return (
    <div className="space-y-4">
      {/* 4 Compact KPI Tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="space-y-1">
          <span className="text-[11px] text-zinc-400">近 7 天有效专注</span>
          <div className="font-mono-num text-2xl font-bold text-white">
            {formatMinutesBrief(insights?.totalFocusMinutes7d ?? 0)}
          </div>
          <span className="text-[11px] text-teal-300">
            近 14 天累计 {formatMinutesBrief(insights?.totalFocusMinutes14d ?? 0)}
          </span>
        </Card>

        <Card className="space-y-1">
          <span className="text-[11px] text-zinc-400">14 天平均理解度</span>
          <div className="font-mono-num text-2xl font-bold text-teal-300">
            {(insights?.avgUnderstanding14d ?? 0).toFixed(1)} <span className="text-sm text-zinc-500">/ 5.0</span>
          </div>
          <span className="text-[11px] text-zinc-500">基于专注收口自评</span>
        </Card>

        <Card className="space-y-1">
          <span className="text-[11px] text-zinc-400">FSRS 成熟卡片</span>
          <div className="font-mono-num text-2xl font-bold text-white">
            {insights?.matureCards ?? 0}
            <span className="text-sm text-zinc-500"> / {insights?.totalCards ?? data.cards.length}</span>
          </div>
          <span className="text-[11px] text-zinc-500">稳定度 ≥ 14 天</span>
        </Card>

        <Card className="space-y-1">
          <span className="text-[11px] text-zinc-400">最近一次模考成绩</span>
          <div className="font-mono-num text-2xl font-bold text-amber-300">
            {insights?.latestExamScore !== null && insights?.latestExamScore !== undefined
              ? `${insights.latestExamScore}`
              : "--"}
          </div>
          <span className="text-[11px] text-zinc-500">共记录 {data.exams.length} 次模考</span>
        </Card>
      </div>

      {/* 14-Day Focus Heatmap + Subject Comparison */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <Flame className="size-4 text-teal-300" /> 近 14 天专注投入节奏
            </h3>
            <span className="text-[11px] text-zinc-500">单位：分钟/天</span>
          </div>

          <div className="grid grid-cols-14 items-end gap-1.5 h-36 pt-2">
            {dailyHeat.map((pt) => {
              const pct = Math.max(8, Math.round((pt.minutes / maxDayMins) * 100));
              return (
                <div key={pt.date} className="flex h-full flex-col items-center justify-end gap-1">
                  <div
                    title={`${pt.date}：${pt.minutes} 分钟（${pt.sessions} 轮）`}
                    className="w-full rounded-t-md transition-all"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: pt.minutes > 0 ? "rgba(45, 212, 191, 0.78)" : "rgba(255,255,255,0.06)",
                    }}
                  />
                  <span className="font-mono-num text-[9px] text-zinc-500">{pt.date.slice(8)}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">分科目投入与掌握度</h3>
          <div className="space-y-3">
            {(insights?.subjectInsights ?? []).map((item) => (
              <div key={item.subjectId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-zinc-200">
                    <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.name}
                  </span>
                  <span className="font-mono-num text-[11px] text-zinc-400">
                    {formatMinutesBrief(item.focusMinutes14d)} · 掌握 {Math.round(item.masteryPercent)}%
                  </span>
                </div>
                <ProgressBar percent={item.masteryPercent} color={item.color} />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Mock Exam Trend + Weak Syllabus Ranking */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <TrendingUp className="size-4 text-teal-300" /> 模考成绩曲线与记录
            </h3>
            <Button variant="secondary" size="sm" onClick={() => setFormOpen((v) => !v)}>
              <Plus className="size-3.5" /> 录入模考
            </Button>
          </div>

          {formOpen ? (
            <form onSubmit={handleAddExam} className="rounded-xl border border-teal-400/25 bg-black/25 p-3 space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="模考名称（例：10 月全真模拟卷一）"
                  className="h-9 rounded-lg border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
                />
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="h-9 rounded-lg border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={totalScore}
                  onChange={(e) => setTotalScore(e.target.value)}
                  placeholder="得分"
                  className="h-9 rounded-lg border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
                />
                <input
                  type="number"
                  value={fullScore}
                  onChange={(e) => setFullScore(e.target.value)}
                  placeholder="满分"
                  className="h-9 rounded-lg border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
                />
                <select
                  value={weakNodeId}
                  onChange={(e) => setWeakNodeId(e.target.value)}
                  className="h-9 rounded-lg border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
                >
                  <option value="">关联失分薄弱考点</option>
                  {data.syllabusNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="一句话失分复盘..."
                  className="h-9 flex-1 rounded-lg border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
                />
                <Button type="submit" variant="primary" size="sm">
                  保存
                </Button>
              </div>
            </form>
          ) : null}

          {examPoints.length > 0 ? (
            <ExamSparkline exams={examPoints} />
          ) : null}

          <div className="divide-y divide-white/[0.06]">
            {data.exams.slice().reverse().map((exam) => (
              <div key={exam.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-zinc-100 truncate">{exam.title}</div>
                  <div className="text-[11px] text-zinc-500">
                    {exam.examDate} {exam.notes ? `· ${exam.notes}` : ""}
                  </div>
                </div>
                <Badge tone="teal">
                  <Award className="size-3" /> {exam.totalScore} / {exam.fullScore}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5 space-y-3">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <AlertTriangle className="size-4 text-amber-300" /> 薄弱考点失分榜
          </h3>
          <div className="space-y-2">
            {(insights?.weakNodes ?? []).map((node) => {
              const subj = data.subjects.find((s) => s.id === node.subjectId);
              return (
                <div
                  key={node.nodeId}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-zinc-100">{node.title}</span>
                    <span className="font-mono-num text-[11px] text-amber-300">
                      掌握 {Math.round(node.masteryScore)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>{subj?.name ?? "科目"}</span>
                    <span>
                      错题 {node.mistakeCount} 道 · 模考失分 {node.lossHits} 次
                    </span>
                  </div>
                </div>
              );
            })}
            {(insights?.weakNodes?.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">暂无薄弱考点记录。</p>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}

function ExamSparkline({ exams }: { exams: BootstrapPayload["exams"] }) {
  const width = 460;
  const height = 96;
  const maxRatio = 1;
  const pts = exams.map((e, i) => {
    const x = exams.length === 1 ? width / 2 : 20 + (i / (exams.length - 1)) * (width - 40);
    const ratio = Math.max(0, Math.min(maxRatio, e.totalScore / Math.max(1, e.fullScore)));
    const y = height - 16 - ratio * (height - 32);
    return { x, y, label: `${e.totalScore}` };
  });
  const path = pts.map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");

  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/25 p-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-24 w-full">
        <path d={path} fill="none" stroke="#2dd4bf" strokeWidth="2.5" strokeLinecap="round" />
        {pts.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="4" fill="#070b0e" stroke="#2dd4bf" strokeWidth="2" />
            <text x={p.x} y={Math.max(12, p.y - 8)} textAnchor="middle" fill="#a1a1aa" fontSize="10">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
