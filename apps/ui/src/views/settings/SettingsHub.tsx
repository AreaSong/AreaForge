import { ArrowRight, Plus, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { forgeApi, isTauriRuntime } from "../../bridge/transport";
import { Badge, Button, Card, InputField, KpiTile, PageHeader } from "../../components/common/Primitives";
import type { LocalUiPrefs } from "../../state/use-ui-prefs";
import type { BootstrapPayload } from "../../types/domain";
import { AiPrivacySection, DataSyncSection, ProfileMotivationSection } from "./SettingsAdvanced";

const SWATCHES = ["#2dd4bf", "#34d399", "#fbbf24", "#38bdf8", "#f87171", "#a78bfa", "#f472b6"];

interface SettingsHubProps {
  route: string;
  data: BootstrapPayload;
  prefs: LocalUiPrefs;
  syncing: boolean;
  onUpdatePrefs: (p: Partial<LocalUiPrefs>) => void;
  onSync: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNavigate: (path: string) => void;
  onNotify: (msg: string) => void;
}

export function SettingsHub(props: SettingsHubProps) {
  const { route, data, prefs, onUpdatePrefs, onRefresh, onNavigate, onNotify } = props;

  if (route === "/settings/exams") {
    return <ExamsSubjectsSection data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/settings/profile") {
    return <ProfileMotivationSection data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/settings/learning") {
    return <LearningPrefsSection prefs={prefs} onUpdatePrefs={onUpdatePrefs} onNotify={onNotify} />;
  }
  if (route === "/settings/ai") {
    return (
      <AiPrivacySection
        data={data}
        prefs={prefs}
        onUpdatePrefs={onUpdatePrefs}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />
    );
  }
  if (route === "/settings/data") {
    return (
      <DataSyncSection
        data={data}
        syncing={props.syncing}
        onSync={props.onSync}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />
    );
  }

  const cards = [
    { path: "/settings/exams", title: "考试与科目分组", desc: "目标考日、动态科目、408 分组与周预算配额" },
    { path: "/settings/profile", title: "个人与恢复", desc: "动机封存保险箱、应急语录库与恢复阶梯" },
    { path: "/settings/learning", title: "学习与界面偏好", desc: "标准深色/纯黑/高对比、紧凑密度与字号比例（纯本机）" },
    { path: "/settings/ai", title: "AI 与隐私闸门", desc: "三层独立授权、OpenAI 兼容配置与零静默外发" },
    { path: "/settings/data", title: "数据与多端同步", desc: "HLC/LWW 私有云同步、全量 JSON 备份导出与合并恢复" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS OVERVIEW · IDE 参数网格"
        title="系统设置、本地存储计数与安全基线"
        subtitle="清晰区分「跨端同步主状态」与「纯本机界面/提醒偏好」，所有数据以本地 SQLite WAL 为权威源。"
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <KpiTile label="科目 / 考纲" value={`${data.subjects.length}/${data.syllabusNodes.length}`} />
        <KpiTile label="闪卡 / 错题" value={data.cards.length} unit="张" />
        <KpiTile label="考点 / 资料" value={`${data.knowledgePoints.length}/${data.resources.length}`} />
        <KpiTile label="模考 / 复测" value={`${data.exams.length}/${data.retests.length}`} />
        <KpiTile label="运行模式" value={isTauriRuntime() ? "原生" : "Web"} tone="text-teal-300" hint={`节点 ${data.settings.nodeId}`} />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <button
            key={c.path}
            type="button"
            onClick={() => onNavigate(c.path)}
            className="forge-card rounded-2xl text-left space-y-1.5 hover:border-teal-400/35 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-sm font-semibold text-white">
              <span>{c.title}</span>
              <ArrowRight className="size-4 text-teal-300" />
            </div>
            <p className="text-xs text-zinc-400">{c.desc}</p>
          </button>
        ))}
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <span>AreaForge V2.1 Cockpit · 存储引擎：SQLite WAL（本地优先）· 同步协议：HLC / LWW</span>
        <Badge tone="emerald">Fail-Closed Bearer + SHA-256 私有附件</Badge>
      </Card>
    </div>
  );
}

function ExamsSubjectsSection({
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
  const [subjName, setSubjName] = useState("");
  const [groupName, setGroupName] = useState("408 统考");
  const [budget, setBudget] = useState("300");
  const [color, setColor] = useState(SWATCHES[0]);

  async function saveWs(e: React.FormEvent) {
    e.preventDefault();
    await forgeApi.upsertWorkspace({
      id: data.workspace.id,
      name: wsName.trim() || "我的备考空间",
      targetExamDate: examDate.trim() || null,
      dailyGoalMinutes: Number(dailyGoal) || 240,
    });
    await onRefresh();
    onNotify("工作区与目标考日已更新");
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!subjName.trim()) return;
    await forgeApi.upsertSubject({
      workspaceId: data.workspace.id,
      name: subjName.trim(),
      color,
      groupName: groupName.trim() || null,
      weeklyBudgetMinutes: Number(budget) || 300,
      targetWeight: 20,
      sortOrder: data.subjects.length,
    });
    setSubjName("");
    await onRefresh();
    onNotify("已添加科目及周预算配额");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS / EXAMS & SUBJECTS"
        title="考试目标、动态科目与周预算分组"
        subtitle="为每个科目设置独立色标、分组（如 408 统考）和周预算时长，自动驱动路线转化表。"
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <form onSubmit={saveWs} className="space-y-3">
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

        <Card className="space-y-3">
          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {data.subjects.map((s) => (
              <div key={s.id} className="forge-tile flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                  <strong className="text-zinc-100">{s.name}</strong>
                  {s.groupName ? <Badge tone="neutral">{s.groupName}</Badge> : null}
                  <span className="font-mono-num text-zinc-500">{s.weeklyBudgetMinutes}m/周</span>
                </span>
                <Button variant="ghost" size="sm" onClick={async () => { await forgeApi.deleteSubject(s.id); await onRefresh(); }}>
                  <Trash2 className="size-3.5 text-zinc-500" />
                </Button>
              </div>
            ))}
          </div>

          <form onSubmit={addSubject} className="space-y-2 border-t border-white/[0.06] pt-3">
            <div className="grid grid-cols-3 gap-2">
              <input value={subjName} onChange={(e) => setSubjName(e.target.value)} placeholder="新科目名" className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-white" />
              <input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="分组（可选）" className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200" />
              <input type="number" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="周预算(分)" className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200" />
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
              <Button type="submit" variant="secondary" size="sm">
                <Plus className="size-3.5" /> 添加科目
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}

function LearningPrefsSection({
  prefs,
  onUpdatePrefs,
  onNotify,
}: {
  prefs: LocalUiPrefs;
  onUpdatePrefs: (p: Partial<LocalUiPrefs>) => void;
  onNotify: (msg: string) => void;
}) {
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS / LEARNING & APPEARANCE · 纯本机偏好"
        title="主题风格、信息密度、字号比例与安静时段"
        subtitle="本页偏好仅保存在当前设备（不跨端互相覆盖），电脑可设高密度、手机/iPad 可设大字号。"
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="text-xs font-semibold text-white">深色主题外观</div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["standard", "标准深色"],
                ["oled", "纯黑 OLED"],
                ["contrast", "高对比度"],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onUpdatePrefs({ theme: id });
                  onNotify(`已切换本机主题：${lbl}`);
                }}
                className={`rounded-xl border py-2.5 text-xs cursor-pointer ${
                  prefs.theme === id ? "border-teal-400/50 bg-teal-400/15 text-teal-100 font-medium" : "border-white/10 text-zinc-400"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="text-xs font-semibold text-white pt-2">信息密度与字号</div>
          <div className="flex flex-wrap gap-2">
            {(["comfortable", "compact"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onUpdatePrefs({ density: d })}
                className={`rounded-lg border px-3 py-1.5 text-xs cursor-pointer ${
                  prefs.density === d ? "border-teal-400/50 bg-teal-400/15 text-teal-100" : "border-white/10 text-zinc-400"
                }`}
              >
                {d === "comfortable" ? "舒适间距" : "IDE 紧凑密度"}
              </button>
            ))}
            {(["100", "112", "125"] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => onUpdatePrefs({ scale: sc })}
                className={`rounded-lg border px-3 py-1.5 font-mono-num text-xs cursor-pointer ${
                  prefs.scale === sc ? "border-teal-400/50 bg-teal-400/15 text-teal-100" : "border-white/10 text-zinc-400"
                }`}
              >
                {sc}%
              </button>
            ))}
          </div>
        </Card>

        <Card className="space-y-3">
          <InputField
            label="当前设备名称（显示于左下角状态栏）"
            value={prefs.deviceLabel}
            onChange={(v) => onUpdatePrefs({ deviceLabel: v })}
          />
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="安静免打扰开始"
              type="time"
              value={prefs.quietStart}
              onChange={(v) => onUpdatePrefs({ quietStart: v })}
            />
            <InputField
              label="安静免打扰结束"
              type="time"
              value={prefs.quietEnd}
              onChange={(v) => onUpdatePrefs({ quietEnd: v })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={prefs.motion === "reduced"}
              onChange={(e) => onUpdatePrefs({ motion: e.target.checked ? "reduced" : "system" })}
            />
            减弱界面动效（Reduced Motion）
          </label>
        </Card>
      </div>
    </div>
  );
}
