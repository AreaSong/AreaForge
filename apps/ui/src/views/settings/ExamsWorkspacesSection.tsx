import { Check, Edit3, FolderGit2, GitMerge, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, InputField, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, Subject } from "../../types/domain";

const SWATCHES = ["#2dd4bf", "#34d399", "#fbbf24", "#38bdf8", "#f87171", "#a78bfa", "#f472b6"];

const STANDARD_408_SUBJECTS = [
  { name: "高等数学", color: "#2dd4bf", groupName: "公共课", weeklyBudgetMinutes: 420 },
  { name: "数据结构", color: "#34d399", groupName: "408 统考", weeklyBudgetMinutes: 300 },
  { name: "英语", color: "#22d3ee", groupName: "公共课", weeklyBudgetMinutes: 240 },
  { name: "计算机组成原理", color: "#fbbf24", groupName: "408 统考", weeklyBudgetMinutes: 270 },
  { name: "政治", color: "#f87171", groupName: "公共课", weeklyBudgetMinutes: 150 },
  { name: "操作系统", color: "#60a5fa", groupName: "408 统考", weeklyBudgetMinutes: 240 },
  { name: "计算机网络", color: "#fb7185", groupName: "408 统考", weeklyBudgetMinutes: 180 },
] as const;

const WORKSPACE_TEMPLATES = [
  { label: "考研 408 统考 (7科)", name: "2027 考研 408 备考空间", goal: 300, seed408: true },
  { label: "公考行测申论", name: "国考/省考上岸空间", goal: 240, seed408: false },
  { label: "CPA / 法考", name: "职业资格冲刺空间", goal: 180, seed408: false },
];

export function ExamsWorkspacesSection({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [wsName, setWsName] = useState(data.workspace.name);
  const [examDate, setExamDate] = useState(data.workspace.targetExamDate ?? "");
  const [dailyGoal, setDailyGoal] = useState(String(data.workspace.dailyGoalMinutes));

  const [newWsName, setNewWsName] = useState("");
  const [newWsGoal, setNewWsGoal] = useState("240");

  const [subjName, setSubjName] = useState("");
  const [groupName, setGroupName] = useState("408 统考");
  const [budget, setBudget] = useState("300");
  const [color, setColor] = useState(SWATCHES[0]);
  const [editingSubj, setEditingSubj] = useState<Subject | null>(null);

  const [mergeSource, setMergeSource] = useState(data.subjects[1]?.id ?? "");
  const [mergeTarget, setMergeTarget] = useState(data.subjects[0]?.id ?? "");

  // 切换工作区或科目列表变更时同步表单状态，避免误将旧工作区配置覆写到新工作区
  useEffect(() => {
    setWsName(data.workspace.name);
    setExamDate(data.workspace.targetExamDate ?? "");
    setDailyGoal(String(data.workspace.dailyGoalMinutes));
    setEditingSubj(null);
    setSubjName("");
    setMergeTarget(data.subjects[0]?.id ?? "");
    setMergeSource(data.subjects[1]?.id ?? "");
  }, [data.workspace.id, data.workspace.name, data.workspace.targetExamDate, data.workspace.dailyGoalMinutes, data.subjects]);

  const duplicateHint = useMemo(() => {
    const seen = new Map<string, Subject>();
    for (const s of data.subjects) {
      const key = s.name.replace(/[\s()（）\-_]/g, "").toLowerCase();
      const hit = seen.get(key);
      if (hit) return { first: hit, dup: s };
      seen.set(key, s);
    }
    return null;
  }, [data.subjects]);

  async function saveWs(e: React.FormEvent) {
    e.preventDefault();
    await forgeApi.upsertWorkspace({
      id: data.workspace.id,
      name: wsName.trim() || "我的备考空间",
      targetExamDate: examDate.trim() || null,
      dailyGoalMinutes: Number(dailyGoal) || 240,
    });
    await onRefresh();
    onNotify("当前工作区配置已保存");
  }

  async function createWorkspace(nameOverride?: string, goalOverride?: number, seed408 = false) {
    const name = (nameOverride ?? newWsName).trim();
    if (!name) return;
    const created = await forgeApi.upsertWorkspace({
      name,
      targetExamDate: null,
      dailyGoalMinutes: goalOverride ?? (Number(newWsGoal) || 240),
    });
    if (seed408) {
      for (let i = 0; i < STANDARD_408_SUBJECTS.length; i++) {
        const s = STANDARD_408_SUBJECTS[i];
        await forgeApi.upsertSubject({
          workspaceId: created.id,
          name: s.name,
          color: s.color,
          groupName: s.groupName,
          weeklyBudgetMinutes: s.weeklyBudgetMinutes,
          targetWeight: 15,
          sortOrder: i,
        });
      }
    }
    await forgeApi.switchWorkspace(created.id);
    setNewWsName("");
    await onRefresh();
    onNotify(seed408 ? `已新建 7 科 408 空间「${created.name}」并切换` : `已新建并切换至工作区「${created.name}」`);
  }

  async function saveSubjectForm(e: React.FormEvent) {
    e.preventDefault();
    if (!subjName.trim()) return;
    await forgeApi.upsertSubject({
      id: editingSubj?.id,
      workspaceId: data.workspace.id,
      name: subjName.trim(),
      color,
      groupName: groupName.trim() || null,
      weeklyBudgetMinutes: Number(budget) || 300,
      targetWeight: editingSubj?.targetWeight ?? 20,
      sortOrder: editingSubj?.sortOrder ?? data.subjects.length,
    });
    setSubjName("");
    setEditingSubj(null);
    await onRefresh();
    onNotify(editingSubj ? "已更新科目信息与周预算" : "已添加新科目");
  }

  function startEditSubject(s: Subject) {
    setEditingSubj(s);
    setSubjName(s.name);
    setGroupName(s.groupName ?? "");
    setBudget(String(s.weeklyBudgetMinutes));
    setColor(s.color);
  }

  async function handleMergeSubjects() {
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) return;
    const report = await forgeApi.mergeSubjects({
      workspaceId: data.workspace.id,
      sourceSubjectId: mergeSource,
      targetSubjectId: mergeTarget,
    });
    await onRefresh();
    onNotify(`科目合并完成：已无损迁移 ${report.movedCount} 条关联数据（支持一键撤销）`);
  }

  async function handleUndoMerge() {
    const report = await forgeApi.undoSubjectMerge();
    await onRefresh();
    onNotify(`已撤销上次科目合并，恢复 ${report.movedCount} 条关联数据`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS / WORKSPACES & SUBJECTS"
        title="多备考工作区切换 · 科目行内编辑 · 重复科目事务合并"
        subtitle="同一设备可并行管理多场考试工作区；科目支持随时修订分组/周预算，并支持无损合并与一键撤销。"
      />

      {/* Multi-Workspace Switcher & Creator */}
      <Card className="space-y-3 border-teal-400/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <FolderGit2 className="size-4 text-teal-300" /> 备考工作区列表 ({data.workspaces.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {WORKSPACE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => void createWorkspace(tpl.name, tpl.goal, tpl.seed408)}
                className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-zinc-300 hover:border-teal-400/40 hover:text-teal-200 cursor-pointer"
              >
                + 模板：{tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {data.workspaces.map((ws) => {
            const active = ws.id === data.workspace.id;
            return (
              <div
                key={ws.id}
                className={`rounded-xl border p-3 text-xs space-y-2 ${
                  active ? "border-teal-400/50 bg-teal-400/12" : "border-white/[0.07] bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="truncate text-white">{ws.name}</strong>
                  {active ? <Badge tone="teal">当前活跃</Badge> : null}
                </div>
                <div className="text-[11px] text-zinc-400 font-mono-num">
                  每日目标 {ws.dailyGoalMinutes}m · 考日 {ws.targetExamDate ?? "未设"}
                </div>
                <div className="flex justify-end gap-1.5">
                  {!active ? (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={async () => {
                          await forgeApi.switchWorkspace(ws.id);
                          await onRefresh();
                          onNotify(`已切换至工作区「${ws.name}」`);
                        }}
                      >
                        <Check className="size-3" /> 切换
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          await forgeApi.deleteWorkspace(ws.id);
                          await onRefresh();
                          onNotify(`已归档工作区「${ws.name}」`);
                        }}
                      >
                        <Trash2 className="size-3 text-zinc-500" />
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-2.5">
          <input
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
            placeholder="新建自定义备考工作区名称..."
            className="h-9 flex-1 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
          />
          <input
            type="number"
            value={newWsGoal}
            onChange={(e) => setNewWsGoal(e.target.value)}
            className="h-9 w-24 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
          />
          <Button variant="primary" size="sm" onClick={() => void createWorkspace()}>
            <Plus className="size-3.5" /> 新建并切换
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Current Workspace Settings + Subject Merge */}
        <div className="space-y-4">
          <Card>
            <form onSubmit={saveWs} className="space-y-3">
              <div className="text-xs font-semibold text-white">当前工作区基本参数</div>
              <InputField label="工作区名称" value={wsName} onChange={setWsName} />
              <div className="grid grid-cols-2 gap-3">
                <InputField label="目标考试日期" type="date" value={examDate} onChange={setExamDate} />
                <InputField label="每日专注目标（分钟）" type="number" value={dailyGoal} onChange={setDailyGoal} />
              </div>
              <Button type="submit" variant="primary" size="sm">
                <Save className="size-3.5" /> 保存工作区
              </Button>
            </form>
          </Card>

          <Card className="space-y-3 border-amber-400/20">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <GitMerge className="size-4 text-amber-300" /> 重复科目事务合并与一键撤销
              </span>
              {data.canUndoSubjectMerge ? (
                <Button variant="secondary" size="sm" onClick={() => void handleUndoMerge()}>
                  <RotateCcw className="size-3 text-amber-300" /> 撤销上次合并
                </Button>
              ) : null}
            </div>
            {duplicateHint ? (
              <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                检测到疑似重复科目：「{duplicateHint.dup.name}」与「{duplicateHint.first.name}」，可选择合并。
              </div>
            ) : null}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={mergeSource}
                onChange={(e) => setMergeSource(e.target.value)}
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
              >
                <option value="">选择待合并来源科目</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    来源：{s.name}
                  </option>
                ))}
              </select>
              <select
                value={mergeTarget}
                onChange={(e) => setMergeTarget(e.target.value)}
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
              >
                <option value="">选择保留目标科目</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    保留：{s.name}
                  </option>
                ))}
              </select>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={!mergeSource || !mergeTarget || mergeSource === mergeTarget}
              onClick={() => void handleMergeSubjects()}
            >
              <GitMerge className="size-3.5 text-amber-300" /> 合并关联考纲/任务/闪卡至保留科目
            </Button>
          </Card>
        </div>

        {/* Subjects Inline Edit & Create */}
        <Card className="space-y-3">
          <div className="text-xs font-semibold text-white">科目列表与周预算配额 ({data.subjects.length})</div>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {data.subjects.map((s) => (
              <div key={s.id} className="forge-tile flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                  <strong className="text-zinc-100 truncate">{s.name}</strong>
                  {s.groupName ? <Badge tone="neutral">{s.groupName}</Badge> : null}
                  <span className="font-mono-num text-zinc-500 shrink-0">{s.weeklyBudgetMinutes}m/周</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => startEditSubject(s)}>
                    <Edit3 className="size-3.5 text-teal-300" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await forgeApi.deleteSubject(s.id);
                      await onRefresh();
                    }}
                  >
                    <Trash2 className="size-3.5 text-zinc-500" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={saveSubjectForm} className="space-y-2 border-t border-white/[0.06] pt-3">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>{editingSubj ? `正在编辑科目：${editingSubj.name}` : "添加新科目"}</span>
              {editingSubj ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSubj(null);
                    setSubjName("");
                  }}
                  className="text-teal-300 cursor-pointer"
                >
                  取消编辑
                </button>
              ) : null}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                value={subjName}
                onChange={(e) => setSubjName(e.target.value)}
                placeholder="科目名称"
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-white"
              />
              <input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="分组（可选）"
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
              />
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="周预算(分)"
                className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`size-5 rounded-full cursor-pointer ${color === c ? "ring-2 ring-white" : ""}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <Button type="submit" variant="primary" size="sm">
                <Plus className="size-3.5" /> {editingSubj ? "更新科目" : "添加科目"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
