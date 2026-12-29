import { ArrowRight, BookMarked, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { LatexBlock } from "../../components/common/LatexBlock";
import { Badge, Button, Card, PageHeader, ProgressBar } from "../../components/common/Primitives";
import type { BootstrapPayload, StudyResource } from "../../types/domain";

const POINT_STATUS: Record<string, { label: string; tone: "neutral" | "amber" | "sky" | "emerald" }> = {
  untouched: { label: "未接触", tone: "neutral" },
  learning: { label: "学习中", tone: "amber" },
  applicable: { label: "可独立应用", tone: "sky" },
  mastered: { label: "稳定掌握", tone: "emerald" },
};

export function PointsWorkstation({
  data,
  onRefresh,
  onNavigate,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onNotify: (msg: string) => void;
}) {
  const [subjectId, setSubjectId] = useState(data.subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [boundary, setBoundary] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const list = data.knowledgePoints.filter(
    (p) => filterStatus === "all" || p.status === filterStatus,
  );

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !subjectId) return;
    await forgeApi.upsertPoint({
      workspaceId: data.workspace.id,
      subjectId,
      title: title.trim(),
      boundaryNote: boundary.trim(),
      status: "learning",
      masteryScore: 45,
    });
    setTitle("");
    setBoundary("");
    await onRefresh();
    onNotify("已新增独立考点");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="KNOWLEDGE POINTS · 考点工作台"
        title="跨考纲独立知识点实体池"
        subtitle="把高频考点与易错边界抽离成独立实体，可直接发起跨科专项复测验证真实掌握。"
        actions={
          <Button variant="primary" size="sm" onClick={() => onNavigate("/test/retests")}>
            去安排专项复测 <ArrowRight className="size-3.5" />
          </Button>
        }
      />

      <Card>
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="sm:col-span-3 h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
          >
            {data.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="考点名称（支持 $LaTeX$）..."
            className="sm:col-span-4 h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
          />
          <input
            value={boundary}
            onChange={(e) => setBoundary(e.target.value)}
            placeholder="易错边界条件说明..."
            className="sm:col-span-3 h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-zinc-100"
          />
          <Button type="submit" variant="primary" size="md" className="sm:col-span-2">
            <Plus className="size-3.5" /> 直创考点
          </Button>
        </form>
      </Card>

      <div className="flex flex-wrap gap-1.5">
        {(["all", "untouched", "learning", "applicable", "mastered"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilterStatus(s)}
            className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
              filterStatus === s ? "bg-teal-400/20 text-teal-200 border border-teal-400/35" : "bg-white/[0.03] text-zinc-400"
            }`}
          >
            {s === "all" ? `全部 (${data.knowledgePoints.length})` : POINT_STATUS[s].label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {list.map((pt) => {
          const subj = data.subjects.find((s) => s.id === pt.subjectId);
          const meta = POINT_STATUS[pt.status] ?? POINT_STATUS.learning;
          return (
            <Card key={pt.id} className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  {subj ? <Badge tone="neutral">{subj.name}</Badge> : null}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await forgeApi.deletePoint(pt.id);
                    await onRefresh();
                  }}
                >
                  <Trash2 className="size-3.5 text-zinc-500" />
                </Button>
              </div>
              <LatexBlock text={pt.title} className="text-sm font-medium text-white" />
              {pt.boundaryNote ? <p className="text-xs text-zinc-400">{pt.boundaryNote}</p> : null}
              <ProgressBar percent={pt.masteryScore} color={subj?.color ?? "#2dd4bf"} />
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function ResourcesWorkstation({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [selected, setSelected] = useState<StudyResource | null>(data.resources[0] ?? null);
  const [title, setTitle] = useState(selected?.title ?? "");
  const [subjectId, setSubjectId] = useState(selected?.subjectId ?? data.subjects[0]?.id ?? "");
  const [md, setMd] = useState(selected?.contentMarkdown ?? "");
  const [progress, setProgress] = useState(selected?.progressPercent ?? 0);

  function loadResource(r: StudyResource | null) {
    setSelected(r);
    setTitle(r?.title ?? "");
    setSubjectId(r?.subjectId ?? data.subjects[0]?.id ?? "");
    setMd(r?.contentMarkdown ?? "");
    setProgress(r?.progressPercent ?? 0);
  }

  async function handleSave() {
    if (!title.trim() || !subjectId) return;
    const saved = await forgeApi.upsertResource({
      id: selected?.id,
      workspaceId: data.workspace.id,
      subjectId,
      kind: "note",
      title: title.trim(),
      contentMarkdown: md,
      progressPercent: progress,
    });
    setSelected(saved);
    await onRefresh();
    onNotify("已保存学习资料/笔记");
  }

  async function convertToCard() {
    if (!title.trim() || !md.trim() || !subjectId) return;
    await forgeApi.upsertCard({
      workspaceId: data.workspace.id,
      subjectId,
      kind: "flashcard",
      front: `【笔记核心】请复述：${title.trim()}`,
      back: md.slice(0, 600),
    });
    await onRefresh();
    onNotify("已一键提炼为 FSRS 记忆闪卡");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="STUDY RESOURCES · 深度笔记与资料库"
        title="Markdown + KaTeX 双栏笔记工作台"
        subtitle="系统沉淀专题推导与教材笔记，随时一键提炼为 FSRS 闪卡。"
        actions={
          <Button variant="primary" size="sm" onClick={() => loadResource(null)}>
            <Plus className="size-3.5" /> 新建深度笔记
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4 space-y-2">
          <div className="text-xs font-semibold text-zinc-300">资料列表 ({data.resources.length})</div>
          {data.resources.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => loadResource(r)}
              className={`w-full rounded-xl border p-2.5 text-left text-xs cursor-pointer space-y-1 ${
                selected?.id === r.id
                  ? "border-teal-400/45 bg-teal-400/12 text-white"
                  : "border-white/[0.06] bg-white/[0.02] text-zinc-300 hover:bg-white/[0.05]"
              }`}
            >
              <div className="flex items-center gap-1.5 font-medium truncate">
                <BookMarked className="size-3.5 text-teal-300 shrink-0" />
                <span className="truncate">{r.title}</span>
              </div>
              <ProgressBar percent={r.progressPercent} />
            </button>
          ))}
        </Card>

        <Card className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap gap-2">
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
            >
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="笔记标题..."
              className="h-9 flex-1 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
            />
            <Button variant="secondary" size="sm" onClick={() => void convertToCard()}>
              <Sparkles className="size-3.5 text-teal-300" /> 转闪卡
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleSave()}>
              保存
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <textarea
              rows={11}
              value={md}
              onChange={(e) => setMd(e.target.value)}
              placeholder="编写 Markdown 与 $LaTeX$ 公式推导..."
              className="w-full rounded-xl border border-white/10 bg-black/40 p-3 font-mono-num text-xs text-zinc-100"
            />
            <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3 overflow-y-auto max-h-[260px]">
              <div className="text-[10px] text-teal-300 mb-2">实时 KaTeX 渲染预览</div>
              <LatexBlock text={md || "右侧实时渲染数学公式与笔记正文..."} className="text-xs text-zinc-200" />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
