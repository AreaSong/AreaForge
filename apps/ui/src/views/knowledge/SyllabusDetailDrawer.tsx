import { BookMarked, CheckCircle2, FileCheck2, Layers, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, ProgressBar } from "../../components/common/Primitives";
import type { BootstrapPayload, SyllabusNode } from "../../types/domain";

interface SyllabusDetailDrawerProps {
  node: SyllabusNode | null;
  data: BootstrapPayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onNotify: (msg: string) => void;
}

export function SyllabusDetailDrawer({
  node,
  data,
  onClose,
  onRefresh,
  onNavigate,
  onNotify,
}: SyllabusDetailDrawerProps) {
  const [newPointTitle, setNewPointTitle] = useState("");
  const [newPointBoundary, setNewPointBoundary] = useState("");

  if (!node) return null;

  const subj = data.subjects.find((s) => s.id === node.subjectId);
  const points = data.knowledgePoints.filter((p) => p.syllabusNodeId === node.id);
  const cards = data.cards.filter((c) => c.syllabusNodeId === node.id);
  const resources = data.resources.filter((r) => r.syllabusNodeId === node.id);
  const retests = data.retests.filter((r) => r.nodeIds.includes(node.id));
  const lossHits = data.exams.flatMap((ex) =>
    ex.lossItems
      .filter((l) => l.syllabusNodeId === node.id)
      .map((l) => ({ examTitle: ex.title, ...l })),
  );

  async function addMasteryCondition() {
    if (!node || !newPointTitle.trim()) return;
    await forgeApi.upsertPoint({
      workspaceId: data.workspace.id,
      subjectId: node.subjectId,
      syllabusNodeId: node.id,
      title: newPointTitle.trim(),
      boundaryNote: newPointBoundary.trim(),
      status: "learning",
      masteryScore: 45,
    });
    setNewPointTitle("");
    setNewPointBoundary("");
    await onRefresh();
    onNotify("已为该考纲节点新增掌握条件（独立考点）");
  }

  async function triggerRetest() {
    if (!node) return;
    await forgeApi.upsertRetest({
      workspaceId: data.workspace.id,
      title: `节点专项复测：${node.title}`,
      method: "recall_explain",
      pointIds: points.map((p) => p.id),
      nodeIds: [node.id],
    });
    await onRefresh();
    onNotify("已创建该考纲节点的专项复测任务");
    onClose();
    onNavigate("/test/retests");
  }

  async function archiveNode() {
    if (!node) return;
    await forgeApi.upsertSyllabus({
      id: node.id,
      subjectId: node.subjectId,
      parentId: node.parentId,
      title: node.title,
      status: "deferred",
      importance: node.importance,
      masteryScore: node.masteryScore,
    });
    await onRefresh();
    onNotify("已将该考纲节点标记为暂缓");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full overflow-y-auto border-l border-white/12 bg-[#0c1116] p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {subj ? <Badge tone="teal">{subj.name}</Badge> : null}
              <Badge tone="sky">掌握度 {node.masteryScore}%</Badge>
            </div>
            <h3 className="text-base font-bold text-white">{node.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <ProgressBar percent={node.masteryScore} color={subj?.color ?? "#2dd4bf"} />

        {/* Pillar 1: Mastery Criteria & Knowledge Points */}
        <Card className="space-y-2.5 border-teal-400/20">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-200">
            <ShieldCheck className="size-4" /> 证明链 1 · 掌握条件与考点边界 ({points.length})
          </div>
          <div className="space-y-1.5">
            {points.map((pt) => (
              <div key={pt.id} className="forge-tile rounded-xl px-3 py-2 text-xs space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-white">{pt.title}</span>
                  <Badge tone={pt.status === "mastered" ? "emerald" : "amber"}>{pt.masteryScore}%</Badge>
                </div>
                {pt.boundaryNote ? <p className="text-[11px] text-zinc-400">{pt.boundaryNote}</p> : null}
              </div>
            ))}
            {points.length === 0 ? (
              <p className="text-[11px] text-zinc-500">尚未登记具体掌握条件，添加一条核心判定边界：</p>
            ) : null}
          </div>
          <div className="grid grid-cols-1 gap-1.5 pt-1">
            <input
              value={newPointTitle}
              onChange={(e) => setNewPointTitle(e.target.value)}
              placeholder="新增掌握条件/考点名称..."
              className="h-8 rounded-lg border border-white/10 bg-black/40 px-2.5 text-xs text-white"
            />
            <div className="flex gap-1.5">
              <input
                value={newPointBoundary}
                onChange={(e) => setNewPointBoundary(e.target.value)}
                placeholder="验收标准或易错边界..."
                className="h-8 flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
              />
              <Button variant="secondary" size="sm" onClick={() => void addMasteryCondition()}>
                <Plus className="size-3.5" /> 挂接条件
              </Button>
            </div>
          </div>
        </Card>

        {/* Pillar 2: Cards / Mistakes / Resources Evidence */}
        <Card className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-white">
            <span className="flex items-center gap-1.5">
              <Layers className="size-4 text-sky-300" /> 证明链 2 · 卡片/错题与资料证据 ({cards.length + resources.length})
            </span>
          </div>
          <div className="space-y-1.5">
            {cards.map((c) => (
              <div key={c.id} className="forge-tile flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs">
                <span className="truncate text-zinc-200">{c.front}</span>
                <Badge tone={c.kind === "mistake" ? "rose" : "teal"}>
                  {c.kind === "mistake" ? "错题" : `稳 ${c.stability.toFixed(0)}d`}
                </Badge>
              </div>
            ))}
            {resources.map((r) => (
              <div key={r.id} className="forge-tile flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs">
                <span className="flex items-center gap-1.5 truncate text-zinc-200">
                  <BookMarked className="size-3 text-teal-300 shrink-0" /> {r.title}
                </span>
                <Badge tone="neutral">{r.progressPercent}%</Badge>
              </div>
            ))}
            {cards.length === 0 && resources.length === 0 ? (
              <p className="text-[11px] text-zinc-500">暂无挂接到本节点的卡片或深度笔记。</p>
            ) : null}
          </div>
        </Card>

        {/* Pillar 3: Retest & Simulation Loss Evidence */}
        <Card className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <FileCheck2 className="size-4 text-emerald-300" /> 证明链 3 · 复测与模考验证 ({retests.length + lossHits.length})
            </span>
            <Button variant="primary" size="sm" onClick={() => void triggerRetest()}>
              <CheckCircle2 className="size-3.5" /> 发起本节点专项复测
            </Button>
          </div>
          <div className="space-y-1.5">
            {retests.map((rt) => (
              <div key={rt.id} className="forge-tile flex items-center justify-between rounded-lg px-2.5 py-2 text-xs">
                <span className="text-zinc-200 truncate">{rt.title}</span>
                <Badge tone={rt.status === "passed" ? "emerald" : rt.status === "failed" ? "rose" : "amber"}>
                  {rt.score !== null ? `${rt.score}分` : "待测"}
                </Badge>
              </div>
            ))}
            {lossHits.map((hit) => (
              <div key={hit.id} className="forge-tile rounded-lg px-2.5 py-2 text-xs text-rose-200">
                模考《{hit.examTitle}》失分 -{hit.lostScore}（{hit.reasonCategory}）：{hit.detail}
              </div>
            ))}
          </div>
        </Card>

        <div className="flex justify-end pt-2">
          <Button variant="ghost" size="sm" onClick={() => void archiveNode()}>
            <Trash2 className="size-3.5 text-zinc-400" /> 标记本节点暂缓
          </Button>
        </div>
      </div>
    </div>
  );
}
