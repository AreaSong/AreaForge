import { Camera, Sparkles, Upload, X } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../bridge/transport";
import { LatexBlock } from "../components/common/LatexBlock";
import { Button, Card } from "../components/common/Primitives";
import type { KnowledgeCard, Subject, SyllabusNode } from "../types/domain";

interface VaultCardEditorProps {
  workspaceId: string;
  subjects: Subject[];
  syllabusNodes: SyllabusNode[];
  initialCard?: KnowledgeCard | null;
  defaultSubjectId: string;
  defaultNodeId: string | null;
  serverBaseUrl: string;
  syncToken: string;
  onSaved: () => Promise<void>;
  onCancel: () => void;
  onNotify: (msg: string) => void;
}

export function VaultCardEditor({
  workspaceId,
  subjects,
  syllabusNodes,
  initialCard,
  defaultSubjectId,
  defaultNodeId,
  serverBaseUrl,
  syncToken,
  onSaved,
  onCancel,
  onNotify,
}: VaultCardEditorProps) {
  const [subjectId, setSubjectId] = useState(initialCard?.subjectId ?? defaultSubjectId);
  const [syllabusNodeId, setSyllabusNodeId] = useState(initialCard?.syllabusNodeId ?? defaultNodeId ?? "");
  const [kind, setKind] = useState<"flashcard" | "mistake">(initialCard?.kind ?? "mistake");
  const [front, setFront] = useState(initialCard?.front ?? "");
  const [back, setBack] = useState(initialCard?.back ?? "");
  const [errorTag, setErrorTag] = useState(initialCard?.errorTag ?? "");
  const [attachments, setAttachments] = useState<string[]>(initialCard?.attachments ?? []);
  const [rawNote, setRawNote] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const subjectNodes = syllabusNodes.filter((n) => n.subjectId === subjectId);

  async function handleAiDraft() {
    if (!rawNote.trim()) return;
    setAiBusy(true);
    try {
      const subjName = subjects.find((s) => s.id === subjectId)?.name ?? "通用";
      const draft = await forgeApi.generateAiCardDraft(rawNote.trim(), subjName, serverBaseUrl, syncToken);
      setFront(draft.front);
      setBack(draft.back);
      if (draft.errorTag) setErrorTag(draft.errorTag);
      onNotify("已生成闪卡草稿，可继续微调");
    } catch {
      onNotify("AI 提炼失败，请检查同步服务或直接手写");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await forgeApi.uploadAttachment(file, serverBaseUrl, syncToken);
      setAttachments((prev) => [...prev, res.url]);
      onNotify(`已附加图片：${res.fileName}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "上传失败");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!front.trim() || !back.trim() || !subjectId) return;
    setSaving(true);
    try {
      await forgeApi.upsertCard({
        id: initialCard?.id,
        workspaceId,
        subjectId,
        syllabusNodeId: syllabusNodeId || null,
        kind,
        front: front.trim(),
        back: back.trim(),
        errorTag: errorTag.trim() || null,
        attachments,
      });
      await onSaved();
      onNotify(initialCard ? "已更新卡片" : "已新增到 FSRS 间隔复习队列");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="border-teal-400/25 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">
          {initialCard ? "编辑知识卡片 / 错题" : "新建错题或 LaTeX 闪卡"}
        </h3>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          <X className="size-4" />
        </Button>
      </div>

      {/* Optional AI Draft Bar */}
      <div className="flex flex-wrap gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
        <input
          value={rawNote}
          onChange={(e) => setRawNote(e.target.value)}
          placeholder="粘贴一段错题笔记，让 AI 一键提炼成正反面闪卡..."
          className="h-8 min-w-[200px] flex-1 bg-transparent px-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
        />
        <Button variant="secondary" size="sm" onClick={handleAiDraft} disabled={aiBusy || !rawNote.trim()}>
          <Sparkles className="size-3.5 text-teal-300" /> {aiBusy ? "提炼中" : "AI 提炼闪卡"}
        </Button>
      </div>

      <form onSubmit={handleSave} className="space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            value={subjectId}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setSyllabusNodeId("");
            }}
            className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={syllabusNodeId}
            onChange={(e) => setSyllabusNodeId(e.target.value)}
            className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
          >
            <option value="">不绑定具体考纲节点</option>
            {subjectNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-black/35 p-1">
            {(["mistake", "flashcard"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`rounded-lg text-xs cursor-pointer ${
                  kind === k ? "bg-teal-400/20 text-teal-200 font-medium" : "text-zinc-400"
                }`}
              >
                {k === "mistake" ? "错题复盘" : "概念闪卡"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-xs text-zinc-400">正面题干 / 提问（支持 $...$ 与 $$...$$）</span>
            <textarea
              rows={4}
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="例：求极限 $\\lim_{x\\to 0} \\frac{\\sin x - x}{x^3}$"
              className="w-full rounded-xl border border-white/10 bg-black/35 p-3 text-xs text-zinc-100 focus:border-teal-400/60 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-xs text-zinc-400">背面解析 / 避坑结论</span>
            <textarea
              rows={4}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="泰勒展开：$$\\sin x = x - \\frac{x^3}{6} + o(x^3)$$，原式 $= -\\frac{1}{6}$"
              className="w-full rounded-xl border border-white/10 bg-black/35 p-3 text-xs text-zinc-100 focus:border-teal-400/60 focus:outline-none"
            />
          </div>
        </div>

        {(front.includes("$") || back.includes("$")) ? (
          <div className="rounded-xl border border-white/10 bg-black/25 p-3 space-y-2">
            <div className="text-[11px] text-teal-300">KaTeX 公式实时预览</div>
            <LatexBlock text={front} className="text-xs text-zinc-100" />
            {back ? <LatexBlock text={back} className="text-xs text-zinc-300 border-t border-white/5 pt-2" /> : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={errorTag}
              onChange={(e) => setErrorTag(e.target.value)}
              placeholder="错因标签（如：忽略边界条件）"
              className="h-8 w-44 rounded-lg border border-white/10 bg-black/35 px-2.5 text-xs text-zinc-200"
            />
            <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-xs text-zinc-300 hover:bg-white/[0.08] cursor-pointer">
              <Camera className="size-3.5 text-teal-300" />
              <Upload className="size-3 text-zinc-400" />
              <span>{uploading ? "上传中..." : "拍照 / 上传题图"}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileSelect}
                className="hidden"
              />
            </label>
            {attachments.length > 0 ? (
              <span className="text-[11px] text-teal-300">已附 {attachments.length} 张图</span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={onCancel}>
              取消
            </Button>
            <Button type="submit" variant="primary" disabled={saving || !front.trim() || !back.trim()}>
              {saving ? "保存中..." : "保存卡片"}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}
