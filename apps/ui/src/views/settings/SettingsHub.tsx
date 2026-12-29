import { ArrowRight, Bell, Send } from "lucide-react";
import { useState } from "react";
import { isTauriRuntime } from "../../bridge/transport";
import { Badge, Button, Card, InputField, KpiTile, PageHeader } from "../../components/common/Primitives";
import type { LocalUiPrefs } from "../../state/use-ui-prefs";
import type { BootstrapPayload } from "../../types/domain";
import { sendTestReminder, type ReminderCategory } from "../../utils/notifications";
import { ExamsWorkspacesSection } from "./ExamsWorkspacesSection";
import { AiPrivacySection, DataSyncSection, ProfileMotivationSection } from "./SettingsAdvanced";
import { SystemDiagnosticsSection } from "./SystemDiagnosticsSection";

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
    return <ExamsWorkspacesSection data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/settings/profile") {
    return <ProfileMotivationSection data={data} onRefresh={onRefresh} onNotify={onNotify} />;
  }
  if (route === "/settings/learning") {
    return (
      <LearningPrefsSection
        data={data}
        prefs={prefs}
        onUpdatePrefs={onUpdatePrefs}
        onNavigate={onNavigate}
        onNotify={onNotify}
      />
    );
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
  if (route === "/settings/system") {
    return <SystemDiagnosticsSection data={data} onNotify={onNotify} />;
  }

  const cards = [
    { path: "/settings/exams", title: "考试、工作区与科目", desc: "多工作区切换、动态科目行内编辑、重复科目事务合并与撤销" },
    { path: "/settings/profile", title: "个人与恢复", desc: "动机封存保险箱、应急语录库与恢复阶梯" },
    { path: "/settings/learning", title: "学习与界面偏好", desc: "标准深色/纯黑/高对比、紧凑密度与字号比例（纯本机）" },
    { path: "/settings/ai", title: "AI 与隐私闸门", desc: "三层独立授权、OpenAI 兼容配置与零静默外发" },
    { path: "/settings/data", title: "数据与多端同步", desc: "HLC/LWW 私有云同步、全量 JSON 备份导出与合并恢复" },
    { path: "/settings/system", title: "系统与更新诊断", desc: "实时健康探活、SQLite WAL 体积、同步日志与 14 张表数据统计" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS OVERVIEW · IDE 参数网格"
        title="系统设置、本地存储计数与安全基线"
        subtitle="清晰区分「跨端同步主状态」与「纯本机界面/提醒偏好」，所有数据以本地 SQLite WAL 为权威源。"
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <KpiTile label="工作区 / 科目" value={`${data.workspaces.length}/${data.subjects.length}`} />
        <KpiTile label="考纲 / 考点" value={`${data.syllabusNodes.length}/${data.knowledgePoints.length}`} />
        <KpiTile label="闪卡 / 错题" value={data.cards.length} unit="张" />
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
        <span>AreaForge V2.2 Cockpit · 存储引擎：SQLite WAL（本地优先）· 同步协议：HLC / LWW</span>
        <Badge tone="emerald">Fail-Closed Bearer + SHA-256 私有附件</Badge>
      </Card>
    </div>
  );
}

function LearningPrefsSection({
  data,
  prefs,
  onUpdatePrefs,
  onNavigate,
  onNotify,
}: {
  data: BootstrapPayload;
  prefs: LocalUiPrefs;
  onUpdatePrefs: (p: Partial<LocalUiPrefs>) => void;
  onNavigate: (path: string) => void;
  onNotify: (msg: string) => void;
}) {
  const [testCat, setTestCat] = useState<ReminderCategory>("review");
  const [perm, setPerm] = useState<string>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported",
  );

  async function requestPerm() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      onNotify("当前运行环境不支持系统通知，测试提醒将通过内置提示条显示");
      return;
    }
    const next = await Notification.requestPermission();
    setPerm(next);
    onNotify(next === "granted" ? "已获得系统前台通知权限" : `通知权限当前为：${next}`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS / LEARNING & REMINDERS · 纯本机偏好与前台提醒"
        title="主题风格、信息密度、安静时段与前台提醒策略"
        subtitle="本页偏好仅保存在当前设备（不跨端互相覆盖）；专注计时中与安静时段内自动静默免打扰。"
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

          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={prefs.motion === "reduced"}
              onChange={(e) => onUpdatePrefs({ motion: e.target.checked ? "reduced" : "system" })}
            />
            减弱界面动效（Reduced Motion）
          </label>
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

          <div className="border-t border-white/[0.08] pt-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Bell className="size-3.5 text-teal-300" /> 前台学习提醒（不后台静默唤醒）
              </span>
              <div className="flex items-center gap-1.5">
                <Badge tone={perm === "granted" ? "emerald" : "neutral"}>
                  权限：{perm === "granted" ? "已授权" : perm === "denied" ? "已拒绝" : perm === "unsupported" ? "仅内置" : "未授权"}
                </Badge>
                {perm !== "granted" && perm !== "unsupported" ? (
                  <Button variant="secondary" size="sm" onClick={() => void requestPerm()}>
                    请求通知权限
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-zinc-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.notifyDueReviews}
                  onChange={(e) => onUpdatePrefs({ notifyDueReviews: e.target.checked })}
                />
                到期复习提醒
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.notifyDailyPlan}
                  onChange={(e) => onUpdatePrefs({ notifyDailyPlan: e.target.checked })}
                />
                今日任务行动提醒
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.notifyEveningClosure}
                  onChange={(e) => onUpdatePrefs({ notifyEveningClosure: e.target.checked })}
                />
                晚间 20:00 后复盘提醒
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.notifySpecificTitle}
                  onChange={(e) => onUpdatePrefs({ notifySpecificTitle: e.target.checked })}
                />
                通知显示具体科目/数量
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <select
                value={testCat}
                onChange={(e) => setTestCat(e.target.value as ReminderCategory)}
                className="h-8 rounded-lg border border-white/10 bg-black/40 px-2 text-xs text-zinc-200"
              >
                <option value="review">测试类别：到期复习</option>
                <option value="plan">测试类别：今日计划</option>
                <option value="evening">测试类别：晚间复盘</option>
              </select>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => sendTestReminder(testCat, data, prefs, onNotify, onNavigate)}
              >
                <Send className="size-3.5 text-teal-300" /> 发送测试提醒
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
