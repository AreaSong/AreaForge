import { AlertTriangle, ArrowRight, CalendarClock, GitCommitHorizontal, Save, Sparkles, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card } from "../../components/common/Primitives";
import type { BootstrapPayload, StudyTask } from "../../types/domain";

interface TaskDetailModalProps {
  task: StudyTask | null;
  data: BootstrapPayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function TaskDetailModal({
  task,
  data,
  onClose,
  onRefresh,
  onNotify,
}: TaskDetailModalProps) {
  const meta = task ? data.taskMeta[task.id] : undefined;
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [nodeId, setNodeId] = useState("");
  const [plannedDate, setPlannedDate] = useState("");
  const [priority, setPriority] = useState(2);
  const [mins, setMins] = useState(45);
  const [note, setNote] = useState("");
  const [prereqIds, setPrereqIds] = useState<string[]>([]);
  const [deferReason, setDeferReason] = useState("");
  const [deferDate, setDeferDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setSubjectId(task.subjectId);
    setNodeId(task.syllabusNodeId ?? "");
    setPlannedDate(task.plannedDate);
    setPriority(task.priority);
    setMins(task.estimatedMinutes);
    setNote(meta?.note ?? "");
    setPrereqIds(meta?.prerequisiteIds ?? []);
    setDeferReason("");
    setErr(null);
  }, [task, meta]);

  if (!task) return null;

  const candidatePrereqs = data.tasks.filter((t) => t.id !== task.id);
  const subjectNodes = data.syllabusNodes.filter((n) => n.subjectId === subjectId);

  function togglePrereq(id: string) {
    setPrereqIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSave() {
    if (!task || !title.trim()) return;
    setErr(null);
    try {
      await forgeApi.saveTaskMeta({
        workspaceId: data.workspace.id,
        taskId: task.id,
        prerequisiteIds: prereqIds,
        note,
      });
      await forgeApi.upsertTask({
        id: task.id,
        workspaceId: data.workspace.id,
        subjectId,
        syllabusNodeId: nodeId || null,
        title: title.trim(),
        plannedDate,
        priority,
        estimatedMinutes: mins,
      });
      await onRefresh();
      onNotify("已保存任务详情与前置依赖");
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "保存失败");
    }
  }

  async function handleAction(action: "defer" | "drop" | "convert_card") {
    if (!task) return;
    await forgeApi.deferOrDropTask({
      workspaceId: data.workspace.id,
      taskId: task.id,
      action,
      targetDate: action === "defer" ? deferDate : undefined,
      reason: deferReason.trim() || undefined,
    });
    await onRefresh();
    onNotify(
      action === "defer"
        ? `任务已显式延后至 ${deferDate}`
        : action === "convert_card"
          ? "已将任务转为复习闪卡并标记完成"
          : "已归档放弃该任务（可在已归档恢复）",
    );
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto border-teal-400/25 bg-[#0d1217] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitCommitHorizontal className="size-4 text-teal-300" />
            <h3 className="text-sm font-bold text-white">行动任务详情与前置依赖</h3>
            {meta && meta.deferCount > 0 ? (
              <Badge tone="amber">曾延后 {meta.deferCount} 次</Badge>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-10 w-full rounded-xl border border-white/10 bg-black/45 px-3 text-sm text-white"
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
            >
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={plannedDate}
              onChange={(e) => setPlannedDate(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
            >
              <option value={3}>高优主线 (P3)</option>
              <option value={2}>常规任务 (P2)</option>
              <option value={1}>保底/弹性 (P1)</option>
            </select>
            <input
              type="number"
              value={mins}
              onChange={(e) => setMins(Number(e.target.value) || 30)}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
            />
          </div>

          <select
            value={nodeId}
            onChange={(e) => setNodeId(e.target.value)}
            className="h-9 w-full rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
          >
            <option value="">不挂载考纲节点</option>
            {subjectNodes.map((n) => (
              <option key={n.id} value={n.id}>
                关联考纲：{n.title}
              </option>
            ))}
          </select>

          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="任务验收标准或备注..."
            className="w-full rounded-xl border border-white/10 bg-black/40 p-2.5 text-xs text-zinc-100"
          />
        </div>

        {/* Prerequisite Dependencies */}
        <div className="space-y-2 border-t border-white/[0.08] pt-3">
          <div className="text-xs font-semibold text-zinc-200">
            前置依赖任务（已选 {prereqIds.length} 项，服务端自动检测循环依赖）
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
            {candidatePrereqs.slice(0, 20).map((cand) => {
              const checked = prereqIds.includes(cand.id);
              return (
                <label
                  key={cand.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.02] px-2.5 py-1.5 text-xs cursor-pointer hover:bg-white/[0.05]"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input type="checkbox" checked={checked} onChange={() => togglePrereq(cand.id)} />
                    <span className={`truncate ${cand.completed ? "line-through text-zinc-500" : "text-zinc-200"}`}>
                      {cand.title}
                    </span>
                  </span>
                  <Badge tone={cand.completed ? "emerald" : "amber"}>
                    {cand.completed ? "已完成" : cand.plannedDate}
                  </Badge>
                </label>
              );
            })}
          </div>
        </div>

        {err ? (
          <div className="flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <AlertTriangle className="size-3.5 shrink-0" /> {err}
          </div>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button variant="primary" size="sm" onClick={() => void handleSave()}>
            <Save className="size-3.5" /> 保存修改
          </Button>
        </div>

        {/* Defer / Drop / Convert Actions */}
        <div className="space-y-2 border-t border-white/[0.08] pt-3">
          <div className="text-xs font-semibold text-amber-200">显式处置（延后原因 / 转复习 / 放弃归档）</div>
          {meta?.lastDeferredReason ? (
            <div className="text-[11px] text-zinc-400">上次延后原因：{meta.lastDeferredReason}</div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              value={deferDate}
              onChange={(e) => setDeferDate(e.target.value)}
              className="h-8 rounded-lg border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
            />
            <input
              value={deferReason}
              onChange={(e) => setDeferReason(e.target.value)}
              placeholder="填写延后/放弃原因（可选）..."
              className="h-8 flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 text-xs text-white"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void handleAction("defer")}>
              <CalendarClock className="size-3.5 text-amber-300" /> 延后至所选日期
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleAction("convert_card")}>
              <Sparkles className="size-3.5 text-teal-300" /> 转为 FSRS 复习闪卡
            </Button>
            <Button variant="danger" size="sm" onClick={() => void handleAction("drop")}>
              <Trash2 className="size-3.5" /> 放弃并归档
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function DebtReorderModal({
  open,
  workspaceId,
  onClose,
  onRefresh,
  onNotify,
}: {
  open: boolean;
  workspaceId: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [spreadDays, setSpreadDays] = useState(4);
  const [preview, setPreview] = useState<StudyTask[]>([]);

  useEffect(() => {
    if (!open) return;
    forgeApi
      .reorderOverdueTasks({ workspaceId, spreadDays, dryRun: true })
      .then(setPreview)
      .catch(() => setPreview([]));
  }, [open, workspaceId, spreadDays]);

  if (!open) return null;

  async function apply() {
    const res = await forgeApi.reorderOverdueTasks({ workspaceId, spreadDays, dryRun: false });
    await onRefresh();
    onNotify(`已按每日学习上限智能重排 ${res.length} 项逾期欠账`);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-lg border-amber-400/30 bg-[#0d1217] p-5 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">逾期欠账智能重排预览</h3>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex items-center justify-between text-xs text-zinc-300">
          <span>摊平到未来几天（按每日专注上限均衡负荷）：</span>
          <select
            value={spreadDays}
            onChange={(e) => setSpreadDays(Number(e.target.value))}
            className="h-8 rounded-lg border border-white/10 bg-black/40 px-2 text-xs text-white"
          >
            {[2, 3, 4, 5, 7].map((d) => (
              <option key={d} value={d}>
                未来 {d} 天
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
          {preview.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">当前没有未完成的逾期任务。</p>
          ) : (
            preview.map((t) => (
              <div key={t.id} className="forge-tile flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs">
                <span className="truncate text-zinc-100">{t.title}</span>
                <Badge tone="teal">
                  <ArrowRight className="size-3" /> {t.plannedDate} ({t.estimatedMinutes}m)
                </Badge>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button variant="primary" size="sm" disabled={preview.length === 0} onClick={() => void apply()}>
            确认执行智能重排 ({preview.length} 项)
          </Button>
        </div>
      </Card>
    </div>
  );
}
