import { Save, X } from "lucide-react";
import { useEffect, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Button, Card } from "../../components/common/Primitives";
import type { BootstrapPayload, KnowledgePoint } from "../../types/domain";

const STATUS_OPTIONS = [
  { id: "untouched", label: "未接触" },
  { id: "learning", label: "学习中" },
  { id: "applicable", label: "可独立应用" },
  { id: "mastered", label: "稳定掌握" },
] as const;

interface PointEditModalProps {
  point: KnowledgePoint | null;
  data: BootstrapPayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function PointEditModal({
  point,
  data,
  onClose,
  onRefresh,
  onNotify,
}: PointEditModalProps) {
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [nodeId, setNodeId] = useState("");
  const [status, setStatus] = useState<string>("learning");
  const [mastery, setMastery] = useState(45);
  const [boundary, setBoundary] = useState("");

  useEffect(() => {
    if (!point) return;
    setTitle(point.title);
    setSubjectId(point.subjectId);
    setNodeId(point.syllabusNodeId ?? "");
    setStatus(point.status);
    setMastery(point.masteryScore);
    setBoundary(point.boundaryNote);
  }, [point]);

  if (!point) return null;

  const subjectNodes = data.syllabusNodes.filter((n) => n.subjectId === subjectId);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!point || !title.trim() || !subjectId) return;
    await forgeApi.upsertPoint({
      id: point.id,
      workspaceId: data.workspace.id,
      subjectId,
      syllabusNodeId: nodeId || null,
      title: title.trim(),
      boundaryNote: boundary.trim(),
      status,
      masteryScore: mastery,
    });
    await onRefresh();
    onNotify("已更新考点内容、掌握状态与考纲挂载");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-lg border-teal-400/25 bg-[#0d1217] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white">编辑独立考点与考纲挂载</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="考点名称（支持 $LaTeX$）..."
            className="h-9 w-full rounded-xl border border-white/10 bg-black/45 px-3 text-xs text-white"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setNodeId("");
              }}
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
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
            >
              <option value="">不挂载考纲节点</option>
              {subjectNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  挂载：{n.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  状态：{opt.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <span>掌握度</span>
              <input
                type="range"
                min={0}
                max={100}
                value={mastery}
                onChange={(e) => setMastery(Number(e.target.value))}
                className="flex-1 accent-teal-400"
              />
              <span className="font-mono-num text-teal-300 w-9 text-right">{mastery}%</span>
            </label>
          </div>

          <textarea
            rows={3}
            value={boundary}
            onChange={(e) => setBoundary(e.target.value)}
            placeholder="易错边界条件、前提假设与验收标准..."
            className="w-full rounded-xl border border-white/10 bg-black/40 p-2.5 text-xs text-zinc-100"
          />

          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Save className="size-3.5" /> 保存修改
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
