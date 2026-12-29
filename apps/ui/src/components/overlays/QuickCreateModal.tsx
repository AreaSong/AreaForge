import { Plus, X } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import type { BootstrapPayload } from "../../types/domain";
import { Button } from "../common/Primitives";

interface QuickCreateModalProps {
  open: boolean;
  data: BootstrapPayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

type CreateKind = "task" | "syllabus" | "flashcard" | "mistake" | "resource";

export function QuickCreateModal({
  open,
  data,
  onClose,
  onRefresh,
  onNotify,
}: QuickCreateModalProps) {
  const [kind, setKind] = useState<CreateKind>("task");
  const [subjectId, setSubjectId] = useState(data.subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [mins, setMins] = useState(45);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  if (!open) return null;

  async function submit(asDraft: boolean) {
    if (!title.trim() || !subjectId) return;
    if (kind === "task") {
      if (asDraft) {
        await forgeApi.upsertPlanDraft({
          workspaceId: data.workspace.id,
          source: "manual",
          category: "task",
          subjectId,
          title: title.trim(),
          rationale: body.trim() || "通过全局快捷创建存入投入草稿箱",
          suggestedDate: date,
          estimatedMinutes: mins,
        });
        onNotify("已存入投入草稿箱（待确认中心裁决）");
      } else {
        await forgeApi.upsertTask({
          workspaceId: data.workspace.id,
          subjectId,
          title: title.trim(),
          plannedDate: date,
          estimatedMinutes: mins,
          priority: 2,
        });
        onNotify("已一键直达正式任务计划");
      }
    } else if (kind === "syllabus") {
      await forgeApi.upsertSyllabus({
        subjectId,
        title: title.trim(),
        status: "learning",
        importance: 4,
        masteryScore: 30,
      });
      onNotify("已新增考纲节点");
    } else if (kind === "resource") {
      await forgeApi.upsertResource({
        workspaceId: data.workspace.id,
        subjectId,
        kind: "note",
        title: title.trim(),
        contentMarkdown: body.trim() || `# ${title.trim()}\n`,
      });
      onNotify("已新建学习资料/笔记");
    } else {
      await forgeApi.upsertCard({
        workspaceId: data.workspace.id,
        subjectId,
        kind,
        front: title.trim(),
        back: body.trim() || "待补充解析",
      });
      onNotify(kind === "mistake" ? "已录入错题本" : "已新建知识卡片");
    }
    setTitle("");
    setBody("");
    await onRefresh();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="forge-glass w-full max-w-lg rounded-2xl p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Plus className="size-4 text-teal-300" /> 全局快捷创建
          </h3>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["task", "任务"],
              ["syllabus", "考纲节点"],
              ["flashcard", "知识卡片"],
              ["mistake", "错题"],
              ["resource", "学习资料"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setKind(id)}
              className={`rounded-lg px-2.5 py-1 text-xs cursor-pointer ${
                kind === id
                  ? "bg-teal-400/20 text-teal-200 border border-teal-400/35 font-medium"
                  : "border border-white/10 bg-white/[0.03] text-zinc-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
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
          {kind === "task" ? (
            <div className="flex gap-1.5">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-9 flex-1 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
              />
              <input
                type="number"
                value={mins}
                onChange={(e) => setMins(Number(e.target.value) || 30)}
                className="h-9 w-16 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
              />
            </div>
          ) : null}
        </div>

        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={kind === "task" ? "任务标题..." : kind === "flashcard" || kind === "mistake" ? "题干 / 正面（支持 $LaTeX$）..." : "标题..."}
          className="w-full h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-zinc-100 focus:border-teal-400/60 focus:outline-none"
        />

        {kind !== "syllabus" ? (
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={kind === "task" ? "可选：补充备注或依据..." : "解析内容 / Markdown 正文..."}
            className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-zinc-100 focus:border-teal-400/60 focus:outline-none"
          />
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          {kind === "task" ? (
            <Button variant="secondary" size="sm" onClick={() => void submit(true)}>
              存入投入草稿箱
            </Button>
          ) : null}
          <Button variant="primary" size="sm" onClick={() => void submit(false)}>
            {kind === "task" ? "一键直达正式计划" : "立即保存"}
          </Button>
        </div>
      </div>
    </div>
  );
}
