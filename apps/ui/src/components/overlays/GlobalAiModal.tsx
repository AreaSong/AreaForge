import { CheckCircle2, Minus, ShieldCheck, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import type { BootstrapPayload, UniversalDraftResponse } from "../../types/domain";
import { Badge, Button } from "../common/Primitives";

interface GlobalAiModalProps {
  open: boolean;
  data: BootstrapPayload;
  localAuthorized: boolean;
  onMinimize: () => void;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const DRAFT_KINDS = [
  { id: "knowledge_card", label: "知识卡片草稿" },
  { id: "plan_draft", label: "行动计划草稿" },
  { id: "learning_tree", label: "考纲学习树草稿" },
  { id: "motivation", label: "低能量动机草稿" },
] as const;

export function GlobalAiModal({
  open,
  data,
  localAuthorized,
  onMinimize,
  onClose,
  onRefresh,
  onNotify,
}: GlobalAiModalProps) {
  const [kind, setKind] = useState<string>("plan_draft");
  const [subjectId, setSubjectId] = useState(data.subjects[0]?.id ?? "");
  const [context, setContext] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<UniversalDraftResponse | null>(null);

  if (!open) return null;

  const subjName = data.subjects.find((s) => s.id === subjectId)?.name ?? "全科";

  async function handleGenerate() {
    if (!context.trim()) return;
    setBusy(true);
    try {
      const res = await forgeApi.generateUniversalDraft(
        kind,
        context.trim(),
        subjName,
        data.settings.syncServerUrl,
        data.settings.syncToken,
      );
      setResult(res);
    } catch {
      onNotify("生成草稿失败");
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyDraft() {
    if (!result) return;
    if (result.kind === "knowledge_card" && subjectId) {
      await forgeApi.upsertCard({
        workspaceId: data.workspace.id,
        subjectId,
        kind: "flashcard",
        front: result.title,
        back: result.content,
        errorTag: result.extra,
      });
      onNotify("已将 AI 草稿保存为知识卡片");
    } else if (result.kind === "learning_tree" && subjectId) {
      await forgeApi.importLearningTree(subjectId, result.content);
      onNotify("已将 AI 考纲树批量导入");
    } else if (result.kind === "motivation") {
      await forgeApi.upsertMotivation({
        workspaceId: data.workspace.id,
        kind: "quote",
        title: result.title,
        content: result.content,
      });
      onNotify("已存入个人动机内容库");
    } else {
      await forgeApi.upsertPlanDraft({
        workspaceId: data.workspace.id,
        source: "ai",
        category: "task",
        subjectId: subjectId || null,
        title: result.title,
        rationale: result.content,
        estimatedMinutes: Number(result.extra) || 45,
      });
      onNotify("已送入确认中心草稿箱（不直接篡改正式计划）");
    }
    setResult(null);
    setContext("");
    await onRefresh();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="forge-glass flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-teal-300" />
            <div>
              <h3 className="text-sm font-semibold text-white">AI 督战草稿助手</h3>
              <p className="text-[11px] text-zinc-400">
                白名单上下文发送前预览，只生成草稿，绝不静默覆盖正式计划。
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" title="最小化到底部 Dock" onClick={onMinimize}>
              <Minus className="size-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-400/20 bg-teal-400/[0.05] px-3 py-2 text-[11px]">
            <span className="flex items-center gap-1.5 text-teal-200">
              <ShieldCheck className="size-3.5" />
              当前设备 AI 授权：{localAuthorized ? "已开启" : "已关闭（仅本地规则引擎）"}
            </span>
            <Badge tone="neutral">{data.settings.aiBaseUrl ? data.settings.aiModel : "本地规则回退"}</Badge>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DRAFT_KINDS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setKind(item.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs cursor-pointer ${
                  kind === item.id
                    ? "bg-teal-400/20 text-teal-200 border border-teal-400/35 font-medium"
                    : "border border-white/10 bg-white/[0.03] text-zinc-400"
                }`}
              >
                {item.label}
              </button>
            ))}
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="ml-auto h-8 rounded-lg border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
            >
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={4}
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="输入本次允许发送的白名单上下文（例如错题摘录、薄弱考点、当前卡壳情绪或章节大纲）..."
            className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-teal-400/60 focus:outline-none"
          />

          <div className="flex justify-end">
            <Button variant="primary" size="sm" disabled={busy || !context.trim()} onClick={handleGenerate}>
              <Sparkles className="size-3.5" /> {busy ? "生成草稿中..." : "预览上下文并生成草稿"}
            </Button>
          </div>

          {result ? (
            <div className="forge-tile rounded-xl p-3.5 space-y-2 border-teal-400/30">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-teal-200">{result.title}</span>
                <Badge tone="teal">
                  {result.source === "openai_compatible" ? "AI 模型生成" : "本地规则草稿"}
                </Badge>
              </div>
              <pre className="whitespace-pre-wrap text-xs text-zinc-200 font-sans leading-relaxed">
                {result.content}
              </pre>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="ghost" size="sm" onClick={() => setResult(null)}>
                  丢弃
                </Button>
                <Button variant="primary" size="sm" onClick={() => void handleApplyDraft()}>
                  <CheckCircle2 className="size-3.5" /> 采纳写入对应工作区
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
