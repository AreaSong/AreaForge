import { Award, CheckCircle2, Edit3, Plus, Timer, Trash2 } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, ExamLossItem, ExamRecord, ExamSubjectScore } from "../../types/domain";

const LOSS_REASONS = ["概念漏洞", "公式不熟", "方法错误", "计算粗心", "时间失控", "题型陌生"];

export function SimulationsWorkstation({
  data,
  onRefresh,
  onStartTimedExam,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onStartTimedExam: (mins: number, title: string) => void;
  onNotify: (msg: string) => void;
}) {
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [title, setTitle] = useState("");
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [durationMinutes, setDurationMinutes] = useState(180);
  const [fullScore, setFullScore] = useState(500);
  const [targetScore, setTargetScore] = useState(390);
  const [subjScores, setSubjScores] = useState<Record<string, number>>({});
  const [lossItems, setLossItems] = useState<ExamLossItem[]>([]);
  const [lossNode, setLossNode] = useState(data.syllabusNodes[0]?.id ?? "");
  const [lossReason, setLossReason] = useState(LOSS_REASONS[0]);
  const [lossPts, setLossPts] = useState(8);
  const [lossDetail, setLossDetail] = useState("");
  const [notes, setNotes] = useState("");

  const totalScore = Object.values(subjScores).reduce((a, b) => a + b, 0);

  function loadExamIntoWizard(ex: ExamRecord) {
    setEditingExamId(ex.id);
    setTitle(ex.title);
    setExamDate(ex.examDate);
    setDurationMinutes(ex.durationMinutes || 180);
    setFullScore(ex.fullScore);
    setTargetScore(ex.targetScore);
    const map: Record<string, number> = {};
    for (const s of ex.subjectScores) map[s.subjectId] = s.score;
    setSubjScores(map);
    setLossItems(ex.lossItems);
    setNotes(ex.notes ?? "");
    setStep(ex.status === "draft" ? 2 : 1);
    onNotify(`已将「${ex.title}」载入 3 步向导继续编辑`);
  }

  function resetWizard() {
    setEditingExamId(null);
    setTitle("");
    setSubjScores({});
    setLossItems([]);
    setNotes("");
    setDurationMinutes(180);
    setStep(1);
  }

  function addLoss() {
    if (!lossDetail.trim()) return;
    const node = data.syllabusNodes.find((n) => n.id === lossNode);
    setLossItems((prev) => [
      ...prev,
      {
        id: `loss-${Date.now()}`,
        subjectId: node?.subjectId ?? null,
        syllabusNodeId: lossNode || null,
        lostScore: lossPts,
        reasonCategory: lossReason,
        detail: lossDetail.trim(),
      },
    ]);
    setLossDetail("");
  }

  async function saveSimulation(status: "draft" | "confirmed", createRemedy: boolean, launchTimed = false) {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const subjectScores: ExamSubjectScore[] = data.subjects
      .filter((s) => (subjScores[s.id] ?? 0) > 0)
      .map((s) => ({ subjectId: s.id, score: subjScores[s.id], fullScore: 150 }));
    const weakNodeIds = Array.from(
      new Set(lossItems.map((l) => l.syllabusNodeId).filter((x): x is string => Boolean(x))),
    );
    await forgeApi.createExam({
      id: editingExamId ?? undefined,
      workspaceId: data.workspace.id,
      title: cleanTitle,
      examDate,
      totalScore: totalScore > 0 ? totalScore : 0,
      fullScore,
      targetScore,
      status,
      durationMinutes,
      subjectScores,
      weakNodeIds,
      lossItems,
      notes: notes.trim() || undefined,
    });
    if (createRemedy && lossItems.length > 0) {
      for (const item of lossItems.slice(0, 3)) {
        await forgeApi.upsertPlanDraft({
          workspaceId: data.workspace.id,
          source: "exam_remedy",
          category: "task",
          subjectId: item.subjectId,
          syllabusNodeId: item.syllabusNodeId,
          title: `模考补救（-${item.lostScore}分·${item.reasonCategory}）：${item.detail}`,
          rationale: `来自模考「${cleanTitle}」第 2 步失分归因`,
          estimatedMinutes: 45,
        });
      }
    }
    resetWizard();
    await onRefresh();
    if (launchTimed) {
      onStartTimedExam(durationMinutes, cleanTitle);
    } else {
      onNotify(createRemedy ? "模考已归档，失分补救项已送入确认中心草稿箱" : "模考草稿已保存，可随时从下方继续编辑");
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SIMULATIONS · 全真模拟考试 3 步闭环"
        title="1. 分科配置/限时开考 → 2. 结构化失分归因 → 3. 补救入草稿"
        subtitle="支持先建草稿直接带入专注页限时开考，也支持随时重开草稿模考续填失分项。"
      />

      {/* 3-Step Wizard */}
      <Card className="border-teal-400/25 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {[
              [1, "1. 配置试卷与分科成绩"],
              [2, "2. 结构化分析失分"],
              [3, "3. 安排补救并确认"],
            ].map(([n, lbl]) => (
              <button
                key={n}
                type="button"
                onClick={() => setStep(n as 1 | 2 | 3)}
                className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
                  step === n ? "bg-teal-400/20 text-teal-200 border border-teal-400/40 font-medium" : "bg-white/[0.03] text-zinc-400"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          {editingExamId ? (
            <div className="flex items-center gap-2">
              <Badge tone="amber">正在续填草稿/档案</Badge>
              <Button variant="ghost" size="sm" onClick={resetWizard}>
                新建空白场次
              </Button>
            </div>
          ) : null}
        </div>

        {step === 1 ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="模考名称（例：11 月全真套卷 #3）"
                className="sm:col-span-2 h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
              />
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
              />
              <input
                type="number"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 180)}
                title="考试时长(分)"
                placeholder="时长(分)"
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-teal-200"
              />
              <input
                type="number"
                value={targetScore}
                onChange={(e) => setTargetScore(Number(e.target.value) || 380)}
                title="目标线"
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-amber-200"
              />
              <input
                type="number"
                value={fullScore}
                onChange={(e) => setFullScore(Number(e.target.value) || 500)}
                title="满分"
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {data.subjects.map((s) => (
                <label key={s.id} className="forge-tile rounded-xl p-2.5 space-y-1">
                  <span className="flex items-center gap-1.5 text-[11px] text-zinc-300">
                    <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.name}
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    value={subjScores[s.id] ?? ""}
                    placeholder="得分"
                    onChange={(e) =>
                      setSubjScores((prev) => ({ ...prev, [s.id]: Number(e.target.value) || 0 }))
                    }
                    className="h-8 w-full rounded-lg border border-white/10 bg-black/40 px-2 font-mono-num text-xs text-white"
                  />
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-num text-xs text-teal-300">
                当前合计：{totalScore} / {fullScore}（目标线 {targetScore} · 限时 {durationMinutes}m）
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!title.trim()}
                  onClick={() => void saveSimulation("draft", false, true)}
                >
                  <Timer className="size-3.5 text-teal-300" /> 保存草稿并限时开考
                </Button>
                <Button variant="primary" size="sm" onClick={() => setStep(2)}>
                  下一步：分析失分 →
                </Button>
              </div>
            </div>
          </div>
        ) : step === 2 ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <select
                value={lossNode}
                onChange={(e) => setLossNode(e.target.value)}
                className="sm:col-span-3 h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
              >
                {data.syllabusNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
              <select
                value={lossReason}
                onChange={(e) => setLossReason(e.target.value)}
                className="sm:col-span-2 h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
              >
                {LOSS_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={lossPts}
                onChange={(e) => setLossPts(Number(e.target.value) || 5)}
                className="sm:col-span-1 h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-rose-200"
              />
              <input
                value={lossDetail}
                onChange={(e) => setLossDetail(e.target.value)}
                placeholder="失分具体描述（例：拉格朗日乘数法漏算边界）"
                className="sm:col-span-4 h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
              />
              <Button variant="secondary" size="sm" className="sm:col-span-2" onClick={addLoss}>
                <Plus className="size-3.5" /> 添加失分项
              </Button>
            </div>

            <div className="space-y-1.5">
              {lossItems.map((l) => (
                <div key={l.id} className="forge-tile flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                  <span>
                    <Badge tone="rose">-{l.lostScore}分 · {l.reasonCategory}</Badge>{" "}
                    <span className="ml-1 text-zinc-200">{l.detail}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setLossItems((prev) => prev.filter((x) => x.id !== l.id))}
                    className="text-zinc-500 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-between">
              <Button variant="ghost" size="sm" onClick={() => setStep(1)}>
                ← 返回录分
              </Button>
              <Button variant="primary" size="sm" onClick={() => setStep(3)}>
                下一步：安排补救 →
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="整场心态、节奏分配与时间复盘..."
              className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-zinc-100"
            />
            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                ← 返回失分分析
              </Button>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => void saveSimulation("draft", false)}>
                  暂存草稿
                </Button>
                <Button variant="primary" size="sm" onClick={() => void saveSimulation("confirmed", true)}>
                  <CheckCircle2 className="size-3.5" /> 确认归档并送补救入草稿箱
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Historical Simulations */}
      <Card className="space-y-2.5">
        <h3 className="text-sm font-semibold text-white">历史全真模考档案 ({data.exams.length})</h3>
        <div className="divide-y divide-white/[0.06]">
          {data.exams.slice().reverse().map((ex) => (
            <div key={ex.id} className="py-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-white">{ex.title}</span>
                  <Badge tone={ex.status === "confirmed" ? "emerald" : "amber"}>
                    {ex.status === "confirmed" ? "已确认追溯" : "草稿待补录"}
                  </Badge>
                  <span className="font-mono-num text-[11px] text-zinc-500">
                    {ex.examDate} · {ex.durationMinutes}m
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={ex.totalScore >= ex.targetScore ? "emerald" : "amber"}>
                    <Award className="size-3" /> {ex.totalScore} / {ex.fullScore}（目标 {ex.targetScore}）
                  </Badge>
                  <Button variant="secondary" size="sm" onClick={() => loadExamIntoWizard(ex)}>
                    <Edit3 className="size-3 text-teal-300" /> {ex.status === "draft" ? "继续编辑草稿" : "修订"}
                  </Button>
                </div>
              </div>
              {ex.lossItems.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {ex.lossItems.map((l) => (
                    <Badge key={l.id} tone="rose">
                      -{l.lostScore}分 {l.reasonCategory}：{l.detail}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
