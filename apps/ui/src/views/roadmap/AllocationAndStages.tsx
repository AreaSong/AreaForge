import { ArchiveRestore, CalendarClock, Check, Edit3, Plus, Trash2, XCircle } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, PageHeader } from "../../components/common/Primitives";
import { ArchiveDrawerModal } from "../../components/overlays/ArchiveDrawerModal";
import type { BootstrapPayload, InsightsSummary, RoadmapStage, StudyTask } from "../../types/domain";
import { DebtReorderModal, TaskDetailModal } from "./TaskDetailModal";

const STAGE_MODES: Record<string, { label: string; tone: "neutral" | "amber" | "teal" | "rose" }> = {
  sustain: { label: "维持", tone: "neutral" },
  recover: { label: "恢复", tone: "amber" },
  reinforce: { label: "强化", tone: "teal" },
  sprint: { label: "冲刺", tone: "rose" },
};

export function AllocationBoard({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [subjectId, setSubjectId] = useState(data.subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [mins, setMins] = useState(45);
  const [selectedTask, setSelectedTask] = useState<StudyTask | null>(null);
  const [debtOpen, setDebtOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const taskById = new Map(data.tasks.map((t) => [t.id, t]));

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const wd = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()];
    return { iso, label: `${iso.slice(5)} ${wd}` };
  });

  const pendingDrafts = data.planDrafts.filter((d) => d.status === "pending");

  async function addPlan(asDraft: boolean) {
    if (!title.trim() || !subjectId) return;
    if (asDraft) {
      await forgeApi.upsertPlanDraft({
        workspaceId: data.workspace.id,
        source: "manual",
        category: "task",
        subjectId,
        title: title.trim(),
        suggestedDate: date,
        estimatedMinutes: mins,
      });
      onNotify("已存入投入草稿箱");
    } else {
      await forgeApi.upsertTask({
        workspaceId: data.workspace.id,
        subjectId,
        title: title.trim(),
        plannedDate: date,
        estimatedMinutes: mins,
      });
      onNotify(`已直达排入 ${date} 正式任务`);
    }
    setTitle("");
    await onRefresh();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="ROLLING ALLOCATION · 未来 7 天投入安排"
        title="7 天日历列排课看板、前置依赖与投入草稿箱"
        subtitle="点击任意任务卡打开详情与前置依赖配置；支持一键智能重排逾期欠账与归档恢复。"
        actions={
          <div className="flex gap-1.5">
            <Button variant="secondary" size="sm" onClick={() => setDebtOpen(true)}>
              <CalendarClock className="size-3.5 text-amber-300" /> 智能重排逾期
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setArchiveOpen(true)}>
              <ArchiveRestore className="size-3.5" /> 已归档
            </Button>
          </div>
        }
      />

      <Card>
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
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
          />
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="排入未来某天的专项学习任务..."
            className="h-9 min-w-[180px] flex-1 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
          />
          <input
            type="number"
            value={mins}
            onChange={(e) => setMins(Number(e.target.value) || 45)}
            className="h-9 w-16 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
          />
          <Button variant="secondary" size="sm" onClick={() => void addPlan(true)}>
            存入草稿箱
          </Button>
          <Button variant="primary" size="sm" onClick={() => void addPlan(false)}>
            <Plus className="size-3.5" /> 直达排课
          </Button>
        </div>
      </Card>

      {/* 7-Day Rolling Columns */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
        {days.map((day, idx) => {
          const items = data.tasks.filter((t) => t.plannedDate === day.iso);
          const totalM = items.reduce((s, t) => s + t.estimatedMinutes, 0);
          return (
            <Card key={day.iso} className={`space-y-2 p-3 ${idx === 0 ? "border-teal-400/35" : ""}`}>
              <div className="flex items-center justify-between text-[11px]">
                <span className={idx === 0 ? "font-semibold text-teal-200" : "text-zinc-300"}>{day.label}</span>
                <span className="font-mono-num text-zinc-500">{totalM}m</span>
              </div>
              <div className="space-y-1.5 min-h-[110px]">
                {items.map((t) => {
                  const subj = data.subjects.find((s) => s.id === t.subjectId);
                  const blocked = (data.taskMeta[t.id]?.prerequisiteIds ?? []).some(
                    (pid) => taskById.get(pid) && !taskById.get(pid)!.completed,
                  );
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTask(t)}
                      className="forge-tile w-full text-left rounded-lg p-2 text-[11px] space-y-1 hover:border-teal-400/35 cursor-pointer"
                    >
                      <div className={`leading-snug ${t.completed ? "line-through text-zinc-500" : "text-zinc-100"}`}>
                        {t.title}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-zinc-500">
                        <span style={{ color: subj?.color }}>{subj?.name}</span>
                        <span className="font-mono-num">
                          {blocked ? <span className="text-amber-300 mr-1">前置未完</span> : null}
                          {t.estimatedMinutes}m
                        </span>
                      </div>
                    </button>
                  );
                })}
                {items.length === 0 ? <div className="py-6 text-center text-[10px] text-zinc-600">空闲</div> : null}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Drafts Inbox */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">投入草稿箱（待裁决 {pendingDrafts.length} 条）</h3>
          <Badge tone="amber">AI / 复盘 / 模考建议隔离缓冲池</Badge>
        </div>
        <div className="space-y-2">
          {pendingDrafts.map((d) => (
            <div key={d.id} className="forge-tile flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 text-xs">
              <div className="min-w-0">
                <div className="font-medium text-white">{d.title}</div>
                <div className="text-[11px] text-zinc-500">{d.rationale}</div>
              </div>
              <div className="flex gap-1.5">
                <Button variant="ghost" size="sm" onClick={async () => { await forgeApi.resolvePlanDraft(d.id, "dismiss"); await onRefresh(); }}>
                  <XCircle className="size-3.5" /> 忽略
                </Button>
                <Button variant="primary" size="sm" onClick={async () => { await forgeApi.resolvePlanDraft(d.id, "confirm"); await onRefresh(); onNotify("已转入正式排期"); }}>
                  <Check className="size-3.5" /> 转为正式任务
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <TaskDetailModal
        task={selectedTask}
        data={data}
        onClose={() => setSelectedTask(null)}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />
      <DebtReorderModal
        open={debtOpen}
        workspaceId={data.workspace.id}
        onClose={() => setDebtOpen(false)}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />
      <ArchiveDrawerModal
        open={archiveOpen}
        workspaceId={data.workspace.id}
        initialTab="tasks"
        onClose={() => setArchiveOpen(false)}
        onRestored={onRefresh}
        onNotify={onNotify}
      />
    </div>
  );
}

export function StagesTrendView({
  data,
  insights,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [windowDays, setWindowDays] = useState<7 | 30>(14 as unknown as 7 | 30);
  const [editingStage, setEditingStage] = useState<RoadmapStage | null>(null);
  const [name, setName] = useState("");
  const [mode, setMode] = useState("reinforce");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date(Date.now() + 45 * 86400_000).toISOString().slice(0, 10));
  const [hours, setHours] = useState(180);
  const [goal, setGoal] = useState("");

  const heat = (insights?.dailyHeat ?? []).slice(-(windowDays === 7 ? 7 : 30));
  const maxMins = Math.max(60, ...heat.map((h) => h.minutes));

  function startEditStage(st: RoadmapStage) {
    setEditingStage(st);
    setName(st.name);
    setMode(st.mode);
    setStartDate(st.startDate);
    setEndDate(st.endDate);
    setHours(st.targetHours);
    setGoal(st.milestoneGoal);
  }

  function resetStageForm() {
    setEditingStage(null);
    setName("");
    setGoal("");
  }

  async function handleAddStage(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await forgeApi.upsertStage({
      id: editingStage?.id,
      workspaceId: data.workspace.id,
      name: name.trim(),
      mode,
      startDate,
      endDate,
      targetHours: hours,
      milestoneGoal: goal,
      sortOrder: editingStage?.sortOrder ?? data.stages.length,
    });
    const wasEdit = Boolean(editingStage);
    resetStageForm();
    await onRefresh();
    onNotify(wasEdit ? "已更新长期阶段与里程碑参数" : "已保存长期阶段里程碑");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="STAGES & TREND · 阶段管理与投入趋势"
        title="长期阶段（维持/恢复/强化/冲刺）与有效投入趋势"
        subtitle="灰色柱为总计时投入，翡翠绿为扣除走神后的真实有效学习时长。"
        actions={
          <div className="flex gap-1 rounded-lg border border-white/10 p-1 text-xs">
            {([7, 30] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWindowDays(w)}
                className={`rounded-md px-2.5 py-0.5 cursor-pointer ${
                  windowDays === w ? "bg-teal-400/20 text-teal-200 font-medium" : "text-zinc-400"
                }`}
              >
                近 {w} 天
              </button>
            ))}
          </div>
        }
      />

      {/* Stacked Actual vs Effective Bar Chart */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-white">每日投入堆叠趋势（总投入 vs 有效学习）</span>
          <span className="text-[11px] text-zinc-400">
            <span className="inline-block size-2 rounded-sm bg-zinc-600 mr-1" />实际投入
            <span className="inline-block size-2 rounded-sm bg-teal-400 ml-3 mr-1" />有效学习
          </span>
        </div>
        <div className="flex items-end gap-1 h-40 pt-2">
          {heat.map((pt) => {
            const totalPct = Math.max(6, Math.round((pt.minutes / maxMins) * 100));
            const effPct = pt.minutes > 0 ? Math.round((pt.effectiveMinutes / pt.minutes) * 100) : 0;
            return (
              <div
                key={pt.date}
                title={`${pt.date}：总计 ${pt.minutes}m / 有效 ${pt.effectiveMinutes}m`}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <div
                  className="relative w-full overflow-hidden rounded-t-md bg-white/12"
                  style={{ height: `${totalPct}%` }}
                >
                  <div
                    className="absolute inset-x-0 bottom-0 bg-teal-400/80"
                    style={{ height: `${effPct}%` }}
                  />
                </div>
                <span className="font-mono-num text-[9px] text-zinc-500">{pt.date.slice(8)}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Stages CRUD */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-2.5">
          <h3 className="text-sm font-semibold text-white">已规划阶段 ({data.stages.length})</h3>
          {data.stages.map((st) => {
            const meta = STAGE_MODES[st.mode] ?? STAGE_MODES.reinforce;
            return (
              <div key={st.id} className="forge-tile rounded-xl p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">{st.name}</span>
                    <Badge tone={meta.tone}>{meta.label}模式</Badge>
                    <span className="font-mono-num text-[11px] text-zinc-500">
                      {st.startDate} ~ {st.endDate} · 目标 {st.targetHours}h
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="ghost" size="sm" title="编辑阶段" onClick={() => startEditStage(st)}>
                      <Edit3 className="size-3.5 text-teal-300" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={async () => { await forgeApi.deleteStage(st.id); await onRefresh(); }}>
                      <Trash2 className="size-3.5 text-zinc-500" />
                    </Button>
                  </div>
                </div>
                {st.milestoneGoal ? <p className="text-xs text-zinc-400">{st.milestoneGoal}</p> : null}
              </div>
            );
          })}
        </Card>

        <Card className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              {editingStage ? `编辑阶段：${editingStage.name}` : "新增长期阶段"}
            </h3>
            {editingStage ? (
              <button type="button" onClick={resetStageForm} className="text-xs text-teal-300 cursor-pointer">
                取消编辑
              </button>
            ) : null}
          </div>
          <form onSubmit={handleAddStage} className="space-y-2.5">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="阶段名称（例：考前押题冲刺）" className="w-full h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white" />
            <div className="grid grid-cols-2 gap-2">
              <select value={mode} onChange={(e) => setMode(e.target.value)} className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200">
                {Object.entries(STAGE_MODES).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}模式</option>
                ))}
              </select>
              <input type="number" value={hours} onChange={(e) => setHours(Number(e.target.value) || 120)} className="h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-zinc-200" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200" />
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200" />
            </div>
            <input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="里程碑验收标准..." className="w-full h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white" />
            <Button type="submit" variant="primary" size="sm" className="w-full">
              <Plus className="size-3.5" /> 保存阶段
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
