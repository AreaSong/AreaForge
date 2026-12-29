import { Cloud, Cpu, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { useState } from "react";
import { forgeApi, getWebSyncToken, isTauriRuntime, setWebSyncToken } from "../bridge/transport";
import { Badge, Button, Card, InputField } from "../components/common/Primitives";
import type { BootstrapPayload } from "../types/domain";

const COLOR_SWATCHES = ["#2dd4bf", "#38bdf8", "#f59e0b", "#a78bfa", "#fb7185", "#34d399"];

interface SettingsViewProps {
  data: BootstrapPayload;
  syncing: boolean;
  onSync: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function SettingsView({ data, syncing, onSync, onRefresh, onNotify }: SettingsViewProps) {
  const [wsName, setWsName] = useState(data.workspace.name);
  const [examDate, setExamDate] = useState(data.workspace.targetExamDate ?? "");
  const [dailyGoal, setDailyGoal] = useState(String(data.workspace.dailyGoalMinutes));

  const [newSubjName, setNewSubjName] = useState("");
  const [newSubjColor, setNewSubjColor] = useState(COLOR_SWATCHES[0]);
  const [newSubjWeight, setNewSubjWeight] = useState("100");

  const [syncUrl, setSyncUrl] = useState(data.settings.syncServerUrl);
  const [syncToken, setSyncToken] = useState(
    isTauriRuntime() ? data.settings.syncToken : getWebSyncToken() || data.settings.syncToken,
  );
  const [aiBaseUrl, setAiBaseUrl] = useState(data.settings.aiBaseUrl);
  const [aiApiKey, setAiApiKey] = useState(data.settings.aiApiKey);
  const [aiModel, setAiModel] = useState(data.settings.aiModel);

  async function handleSaveWorkspace(e: React.FormEvent) {
    e.preventDefault();
    await forgeApi.upsertWorkspace({
      id: data.workspace.id,
      name: wsName.trim() || "我的备考工作区",
      targetExamDate: examDate.trim() || null,
      dailyGoalMinutes: Math.max(30, Number(dailyGoal) || 240),
    });
    await onRefresh();
    onNotify("工作区配置已保存");
  }

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubjName.trim()) return;
    await forgeApi.upsertSubject({
      workspaceId: data.workspace.id,
      name: newSubjName.trim(),
      color: newSubjColor,
      targetWeight: Math.max(10, Number(newSubjWeight) || 100),
      sortOrder: data.subjects.length,
    });
    setNewSubjName("");
    await onRefresh();
    onNotify("已添加动态科目");
  }

  async function handleSaveSyncAndAi(e: React.FormEvent) {
    e.preventDefault();
    if (!isTauriRuntime()) {
      setWebSyncToken(syncToken);
    }
    await forgeApi.updateSettings({
      syncServerUrl: syncUrl.trim(),
      syncToken: syncToken.trim(),
      aiBaseUrl: aiBaseUrl.trim(),
      aiApiKey: aiApiKey.trim(),
      aiModel: aiModel.trim(),
    });
    await onRefresh();
    onNotify("多端同步与 AI 配置已更新");
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Workspace Settings */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">工作区与备考目标</h3>
          <Badge tone="teal">{isTauriRuntime() ? "原生离线模式" : "Web 直连模式"}</Badge>
        </div>

        <form onSubmit={handleSaveWorkspace} className="space-y-3">
          <InputField label="工作区名称" value={wsName} onChange={setWsName} />
          <div className="grid grid-cols-2 gap-3">
            <InputField label="目标考试日期" type="date" value={examDate} onChange={setExamDate} />
            <InputField
              label="每日专注目标（分钟）"
              type="number"
              value={dailyGoal}
              onChange={setDailyGoal}
            />
          </div>
          <Button type="submit" variant="primary" size="sm">
            <Save className="size-3.5" /> 保存工作区
          </Button>
        </form>
      </Card>

      {/* Dynamic Subjects CRUD */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">动态科目管理</h3>
          <span className="text-xs text-zinc-500">支持任意考试科目自定义</span>
        </div>

        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {data.subjects.map((subj) => (
            <div
              key={subj.id}
              className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2"
            >
              <div className="flex items-center gap-2 text-xs">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: subj.color }} />
                <span className="font-medium text-zinc-100">{subj.name}</span>
                <span className="font-mono-num text-[11px] text-zinc-500">权重 {subj.targetWeight}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                title="删除科目"
                onClick={async () => {
                  await forgeApi.deleteSubject(subj.id);
                  await onRefresh();
                  onNotify(`已移除科目：${subj.name}`);
                }}
              >
                <Trash2 className="size-3.5 text-zinc-500 hover:text-rose-300" />
              </Button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddSubject} className="space-y-2 border-t border-white/[0.06] pt-3">
          <div className="flex gap-2">
            <input
              value={newSubjName}
              onChange={(e) => setNewSubjName(e.target.value)}
              placeholder="新增科目（如：专业课二 / 雅思写作）"
              className="h-9 flex-1 rounded-xl border border-white/10 bg-black/35 px-3 text-xs text-zinc-100"
            />
            <input
              type="number"
              value={newSubjWeight}
              onChange={(e) => setNewSubjWeight(e.target.value)}
              className="h-9 w-20 rounded-xl border border-white/10 bg-black/35 px-2 text-xs text-zinc-100"
            />
            <Button type="submit" variant="secondary" size="md">
              <Plus className="size-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-zinc-500">色标：</span>
            {COLOR_SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewSubjColor(c)}
                className={`size-5 rounded-full cursor-pointer ${
                  newSubjColor === c ? "ring-2 ring-white ring-offset-2 ring-offset-[#0d1518]" : ""
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </form>
      </Card>

      {/* Multi-Device Sync & AI Config */}
      <Card className="lg:col-span-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="size-4 text-teal-300" />
            <h3 className="text-sm font-semibold text-white">多端增量同步（HLC / LWW）与 AI 督战</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-[11px] text-zinc-500">
              设备节点：{data.settings.nodeId.slice(0, 14)}
            </span>
            <Button variant="primary" size="sm" onClick={() => void onSync()} disabled={syncing}>
              <RefreshCw className={`size-3.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "双向同步中..." : "立即同步"}
            </Button>
          </div>
        </div>

        <form onSubmit={handleSaveSyncAndAi} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
            <div className="text-xs font-medium text-teal-200">私有同步服务器（forge-server）</div>
            <InputField
              label="服务器地址"
              value={syncUrl}
              onChange={setSyncUrl}
              placeholder="https://forge.example.com"
            />
            <InputField
              label="Bearer 访问令牌（FORGE_SYNC_TOKEN）"
              type="password"
              value={syncToken}
              onChange={setSyncToken}
              placeholder="与服务端环境变量保持一致"
            />
            <div className="text-[11px] text-zinc-500 font-mono-num">
              最近游标：{data.settings.lastSyncedHlc || "尚未同步"}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-sky-200">
              <Cpu className="size-3.5" /> OpenAI 兼容模型（可选，留空自动启用本地规则引擎）
            </div>
            <InputField
              label="API Base URL"
              value={aiBaseUrl}
              onChange={setAiBaseUrl}
              placeholder="https://api.openai.com/v1"
            />
            <div className="grid grid-cols-2 gap-2">
              <InputField
                label="API Key"
                type="password"
                value={aiApiKey}
                onChange={setAiApiKey}
                placeholder="sk-..."
              />
              <InputField
                label="模型名称"
                value={aiModel}
                onChange={setAiModel}
                placeholder="gpt-4o-mini"
              />
            </div>
          </div>

          <div className="md:col-span-2 flex justify-end">
            <Button type="submit" variant="secondary">
              <Save className="size-3.5" /> 保存同步与 AI 设置
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
