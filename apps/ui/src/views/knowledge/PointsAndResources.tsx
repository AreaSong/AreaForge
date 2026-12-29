import { ArchiveRestore, ArrowRight, BookMarked, CalendarPlus, Edit3, Paperclip, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { LatexBlock } from "../../components/common/LatexBlock";
import { Badge, Button, Card, PageHeader, ProgressBar } from "../../components/common/Primitives";
import { ArchiveDrawerModal } from "../../components/overlays/ArchiveDrawerModal";
import type { BootstrapPayload, KnowledgePoint, StudyResource } from "../../types/domain";
import { PointEditModal } from "./PointEditModal";
import { AttachmentListBar, AttachmentPreviewModal } from "./ResourcePreviewPanel";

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
  const [editingPoint, setEditingPoint] = useState<KnowledgePoint | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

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
          <div className="flex gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => setArchiveOpen(true)}>
              <ArchiveRestore className="size-3.5" /> 已归档
            </Button>
            <Button variant="primary" size="sm" onClick={() => onNavigate("/test/retests")}>
              去安排专项复测 <ArrowRight className="size-3.5" />
            </Button>
          </div>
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
          const node = data.syllabusNodes.find((n) => n.id === pt.syllabusNodeId);
          const meta = POINT_STATUS[pt.status] ?? POINT_STATUS.learning;
          return (
            <Card key={pt.id} className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  {subj ? <Badge tone="neutral">{subj.name}</Badge> : null}
                  {node ? <Badge tone="sky">{node.title}</Badge> : null}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" title="编辑考点与考纲挂载" onClick={() => setEditingPoint(pt)}>
                    <Edit3 className="size-3.5 text-teal-300" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await forgeApi.deletePoint(pt.id);
                      await onRefresh();
                      onNotify("已归档该考点（可从已归档恢复）");
                    }}
                  >
                    <Trash2 className="size-3.5 text-zinc-500" />
                  </Button>
                </div>
              </div>
              <LatexBlock text={pt.title} className="text-sm font-medium text-white" />
              {pt.boundaryNote ? <p className="text-xs text-zinc-400">{pt.boundaryNote}</p> : null}
              <ProgressBar percent={pt.masteryScore} color={subj?.color ?? "#2dd4bf"} />
            </Card>
          );
        })}
      </div>

      <PointEditModal
        point={editingPoint}
        data={data}
        onClose={() => setEditingPoint(null)}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />

      <ArchiveDrawerModal
        open={archiveOpen}
        workspaceId={data.workspace.id}
        initialTab="knowledge_points"
        onClose={() => setArchiveOpen(false)}
        onRestored={onRefresh}
        onNotify={onNotify}
      />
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
  const [nodeId, setNodeId] = useState(selected?.syllabusNodeId ?? "");
  const [kind, setKind] = useState(selected?.kind ?? "note");
  const [md, setMd] = useState(selected?.contentMarkdown ?? "");
  const [attachments, setAttachments] = useState<string[]>(selected?.attachments ?? []);
  const [progress, setProgress] = useState(selected?.progressPercent ?? 0);
  const [uploading, setUploading] = useState(false);
  const [previewRef, setPreviewRef] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const subjectNodes = data.syllabusNodes.filter((n) => n.subjectId === subjectId);

  function loadResource(r: StudyResource | null) {
    setSelected(r);
    setTitle(r?.title ?? "");
    setSubjectId(r?.subjectId ?? data.subjects[0]?.id ?? "");
    setNodeId(r?.syllabusNodeId ?? "");
    setKind(r?.kind ?? "note");
    setMd(r?.contentMarkdown ?? "");
    setAttachments(r?.attachments ?? []);
    setProgress(r?.progressPercent ?? 0);
  }

  async function handleSave() {
    if (!title.trim() || !subjectId) return;
    const saved = await forgeApi.upsertResource({
      id: selected?.id,
      workspaceId: data.workspace.id,
      subjectId,
      syllabusNodeId: nodeId || null,
      kind,
      title: title.trim(),
      contentMarkdown: md,
      attachments,
      progressPercent: progress,
    });
    setSelected(saved);
    await onRefresh();
    onNotify("已保存学习资料、附件与考纲挂接");
  }

  async function handleFileUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await forgeApi.uploadAttachment(
        file,
        data.settings.syncServerUrl,
        data.settings.syncToken,
      );
      setAttachments((prev) => [...prev, uploaded.url]);
      onNotify(`已上传私有附件「${uploaded.fileName}」，点击预览可内联阅读`);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "上传附件失败");
    } finally {
      setUploading(false);
    }
  }

  async function convertToCard() {
    if (!title.trim() || !md.trim() || !subjectId) return;
    await forgeApi.upsertCard({
      workspaceId: data.workspace.id,
      subjectId,
      syllabusNodeId: nodeId || null,
      kind: "flashcard",
      front: `【资料核心】请复述：${title.trim()}`,
      back: md.slice(0, 600),
      attachments,
    });
    await onRefresh();
    onNotify("已一键提炼为 FSRS 记忆闪卡");
  }

  async function convertToTask() {
    if (!title.trim() || !subjectId) return;
    await forgeApi.upsertTask({
      workspaceId: data.workspace.id,
      subjectId,
      syllabusNodeId: nodeId || null,
      title: `精读资料：${title.trim()}`,
      plannedDate: new Date().toISOString().slice(0, 10),
      priority: 2,
      estimatedMinutes: 45,
    });
    await onRefresh();
    onNotify("已从该资料生成今日 45 分钟学习任务");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="STUDY RESOURCES · 深度笔记与 PDF/图片资料库"
        title="Markdown + KaTeX 双栏笔记与私有附件内联预览"
        subtitle="支持上传 PDF 讲义/图片截图并经鉴权通道内联阅读，双向挂接考纲、任务与 FSRS 闪卡。"
        actions={
          <div className="flex gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => setArchiveOpen(true)}>
              <ArchiveRestore className="size-3.5" /> 已归档
            </Button>
            <Button variant="primary" size="sm" onClick={() => loadResource(null)}>
              <Plus className="size-3.5" /> 新建深度笔记
            </Button>
          </div>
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
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 font-medium truncate">
                  <BookMarked className="size-3.5 text-teal-300 shrink-0" />
                  <span className="truncate">{r.title}</span>
                </span>
                {r.attachments.length > 0 ? (
                  <Badge tone="sky">
                    <Paperclip className="size-2.5" /> {r.attachments.length}
                  </Badge>
                ) : null}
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
            <select
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200 max-w-[180px]"
            >
              <option value="">挂接考纲章节（可选）</option>
              {subjectNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="资料或笔记标题..."
              className="h-9 flex-1 min-w-[160px] rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 text-xs text-zinc-200 hover:bg-white/[0.08] cursor-pointer">
                <Paperclip className="size-3.5 text-teal-300" />
                {uploading ? "上传中..." : "上传 PDF / 图片"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => void handleFileUpload(e.target.files?.[0])}
                />
              </label>
              <label className="flex items-center gap-1.5 text-xs text-zinc-400">
                进度
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value) || 0)}
                  className="h-7 w-14 rounded-lg border border-white/10 bg-black/40 px-2 font-mono-num text-xs text-white"
                />
                %
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button variant="ghost" size="sm" onClick={() => void convertToTask()}>
                <CalendarPlus className="size-3.5 text-sky-300" /> 转任务
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void convertToCard()}>
                <Sparkles className="size-3.5 text-teal-300" /> 转闪卡
              </Button>
              {selected ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await forgeApi.deleteResource(selected.id);
                    loadResource(null);
                    await onRefresh();
                    onNotify("已归档该资料（可一键恢复）");
                  }}
                >
                  <Trash2 className="size-3.5 text-zinc-500" />
                </Button>
              ) : null}
              <Button variant="primary" size="sm" onClick={() => void handleSave()}>
                保存
              </Button>
            </div>
          </div>

          <AttachmentListBar
            attachments={attachments}
            onPreview={setPreviewRef}
            onRemove={(ref) => setAttachments((prev) => prev.filter((x) => x !== ref))}
          />

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <textarea
              rows={10}
              value={md}
              onChange={(e) => setMd(e.target.value)}
              placeholder="编写 Markdown 与 $LaTeX$ 公式推导..."
              className="w-full rounded-xl border border-white/10 bg-black/40 p-3 font-mono-num text-xs text-zinc-100"
            />
            <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3 overflow-y-auto max-h-[245px]">
              <div className="text-[10px] text-teal-300 mb-2">实时 KaTeX 渲染预览</div>
              <LatexBlock text={md || "右侧实时渲染数学公式与笔记正文..."} className="text-xs text-zinc-200" />
            </div>
          </div>
        </Card>
      </div>

      <AttachmentPreviewModal
        rawRef={previewRef}
        serverBaseUrl={data.settings.syncServerUrl}
        token={data.settings.syncToken}
        onClose={() => setPreviewRef(null)}
      />

      <ArchiveDrawerModal
        open={archiveOpen}
        workspaceId={data.workspace.id}
        initialTab="study_resources"
        onClose={() => setArchiveOpen(false)}
        onRestored={onRefresh}
        onNotify={onNotify}
      />
    </div>
  );
}
