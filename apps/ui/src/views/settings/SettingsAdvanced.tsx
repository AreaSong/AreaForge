import { Cloud, Cpu, Download, Lock, Plus, RefreshCw, Save, ShieldCheck, Trash2, Upload, Wifi } from "lucide-react";
import { useState } from "react";
import { forgeApi, getWebSyncToken, isTauriRuntime, setWebSyncToken } from "../../bridge/transport";
import { Badge, Button, Card, InputField, PageHeader } from "../../components/common/Primitives";
import type { LocalUiPrefs } from "../../state/use-ui-prefs";
import type { AiTestResponse, BootstrapPayload, SyncBatch } from "../../types/domain";

const VAULT_KINDS = [
  { id: "vault_why", label: "为什么开始" },
  { id: "vault_fear", label: "最不想回到的状态" },
  { id: "vault_ideal", label: "想成为怎样的人" },
  { id: "vault_letter", label: "给未来自己的话" },
  { id: "quote", label: "心态救援语录" },
  { id: "diary", label: "阶段日记" },
] as const;

export function ProfileMotivationSection({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [kind, setKind] = useState<string>("quote");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    await forgeApi.upsertMotivation({
      workspaceId: data.workspace.id,
      kind,
      title: title.trim() || VAULT_KINDS.find((k) => k.id === kind)?.label || "动机锚点",
      content: content.trim(),
      pinned: true,
    });
    setTitle("");
    setContent("");
    await onRefresh();
    onNotify("已封存入动机保险箱，将在「我学不下去了」时优先唤醒");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS / PROFILE & RECOVERY · 个人与动机保险箱"
        title="动机封存保险箱与低能量救援内容库"
        subtitle="把清醒时写下的承诺封存下来，当低能量或想放弃时直接由顶栏救援按钮唤醒。"
      />

      <Card className="space-y-3 border-amber-400/20">
        <form onSubmit={handleAdd} className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-black/40 px-2.5 text-xs text-zinc-200"
            >
              {VAULT_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="标题..."
              className="h-9 flex-1 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
            />
          </div>
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="写下真实且有力量的一段话..."
            className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-zinc-100"
          />
          <Button type="submit" variant="primary" size="sm">
            <Plus className="size-3.5" /> 封存至动机库
          </Button>
        </form>
      </Card>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {data.motivations.map((m) => (
          <Card key={m.id} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Lock className="size-3.5 text-amber-300" />
                <span className="text-sm font-semibold text-white">{m.title}</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await forgeApi.deleteMotivation(m.id);
                  await onRefresh();
                }}
              >
                <Trash2 className="size-3.5 text-zinc-500" />
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-zinc-300">{m.content}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AiPrivacySection({
  data,
  prefs,
  onUpdatePrefs,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  prefs: LocalUiPrefs;
  onUpdatePrefs: (p: Partial<LocalUiPrefs>) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [baseUrl, setBaseUrl] = useState(data.settings.aiBaseUrl);
  const [apiKey, setApiKey] = useState(data.settings.aiApiKey);
  const [model, setModel] = useState(data.settings.aiModel);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AiTestResponse | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await forgeApi.updateSettings({
      aiBaseUrl: baseUrl.trim(),
      aiApiKey: apiKey.trim(),
      aiModel: model.trim(),
    });
    await onRefresh();
    onNotify("AI Provider 配置已保存");
  }

  async function handleTestConnection() {
    setTesting(true);
    try {
      const res = await forgeApi.testAiProvider(
        { baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), model: model.trim() },
        data.settings.syncServerUrl,
        data.settings.syncToken,
      );
      setTestResult(res);
      onNotify(res.ok ? `AI 连通性探测正常 (${res.latencyMs}ms)` : "AI 连通性探测失败，请检查配置");
    } catch (e) {
      setTestResult({
        ok: false,
        mode: "error",
        model: model || "unknown",
        latencyMs: 0,
        message: e instanceof Error ? e.message : "连通性探测请求异常",
      });
    } finally {
      setTesting(false);
    }
  }

  async function handleClearKey() {
    setApiKey("");
    await forgeApi.updateSettings({ aiApiKey: "" });
    setTestResult(null);
    await onRefresh();
    onNotify("已清除本地保存的 AI API Key，现自动使用本地规则引擎");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS / AI & PRIVACY · 三层隐私闸门"
        title="AI 辅助与最小化上下文外发边界"
        subtitle="严禁静默外呼：只有同时通过服务端闸门、全局配置与本机设备授权才会外发白名单预览文本，否则自动走本地规则引擎。"
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">第 1 闸门 · 本机授权</span>
            <Badge tone={prefs.localAiAuthorized ? "emerald" : "amber"}>
              {prefs.localAiAuthorized ? "已授权" : "已锁定"}
            </Badge>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={prefs.localAiAuthorized}
              onChange={(e) => onUpdatePrefs({ localAiAuthorized: e.target.checked })}
            />
            允许当前设备使用 AI 草稿生成
          </label>
        </Card>
        <Card className="space-y-1.5">
          <span className="text-xs text-zinc-400">第 2 闸门 · 写入边界</span>
          <div className="flex items-center gap-1.5 text-xs text-teal-200">
            <ShieldCheck className="size-4" /> 只输出草稿，绝不覆盖主计划
          </div>
        </Card>
        <Card className="space-y-1.5">
          <span className="text-xs text-zinc-400">第 3 闸门 · 离线回退</span>
          <div className="flex items-center gap-1.5 text-xs text-zinc-200">
            <Cpu className="size-4 text-sky-300" /> 留空自动切换本地规则引擎
          </div>
        </Card>
      </div>

      <Card>
        <form onSubmit={handleSave} className="space-y-3">
          <InputField label="OpenAI 兼容 API Base URL" value={baseUrl} onChange={setBaseUrl} placeholder="https://api.openai.com/v1" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField label="API Key" type="password" value={apiKey} onChange={setApiKey} placeholder="sk-..." />
            <InputField label="模型名称" value={model} onChange={setModel} placeholder="gpt-4o-mini" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" size="sm">
              <Save className="size-3.5" /> 保存 AI 配置
            </Button>
            <Button type="button" variant="secondary" size="sm" disabled={testing} onClick={() => void handleTestConnection()}>
              <Wifi className="size-3.5 text-teal-300" /> {testing ? "探测中..." : "测试连通性"}
            </Button>
            {apiKey.trim() || data.settings.aiApiKey.trim() ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => void handleClearKey()}>
                <Trash2 className="size-3.5 text-rose-300" /> 清除已存密钥
              </Button>
            ) : null}
          </div>
          {testResult ? (
            <div
              className={`rounded-xl border px-3 py-2 text-xs ${
                testResult.ok
                  ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-100"
                  : "border-rose-400/35 bg-rose-500/10 text-rose-200"
              }`}
            >
              <span className="font-mono-num mr-2">[{testResult.mode} · {testResult.latencyMs}ms]</span>
              {testResult.message}
            </div>
          ) : null}
        </form>
      </Card>
    </div>
  );
}

export function DataSyncSection({
  data,
  syncing,
  onSync,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  syncing: boolean;
  onSync: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [syncUrl, setSyncUrl] = useState(data.settings.syncServerUrl);
  const [syncToken, setSyncToken] = useState(
    isTauriRuntime() ? data.settings.syncToken : getWebSyncToken() || data.settings.syncToken,
  );
  const [importJson, setImportJson] = useState("");

  async function saveSync(e: React.FormEvent) {
    e.preventDefault();
    if (!isTauriRuntime()) setWebSyncToken(syncToken);
    await forgeApi.updateSettings({ syncServerUrl: syncUrl.trim(), syncToken: syncToken.trim() });
    await onRefresh();
    onNotify("同步服务器配置已保存");
  }

  async function handleExportJson() {
    const bundle = await forgeApi.exportFullBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `areaforge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`已导出全量备份（共 ${bundle.records.length} 条 HLC 操作记录）`);
  }

  async function handleImportJson() {
    try {
      const parsed = JSON.parse(importJson) as SyncBatch;
      const report = await forgeApi.importFullBundle(parsed);
      setImportJson("");
      await onRefresh();
      onNotify(`备份恢复完成：合并 ${report.applied} 条，跳过旧版本 ${report.skipped} 条`);
    } catch {
      onNotify("JSON 格式无效，请粘贴由 AreaForge 导出的备份文件");
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS / DATA & SYNC · 多端增量同步与备份"
        title="HLC/LWW 私有云同步与全量 JSON 备份恢复"
        subtitle="支持 macOS / Windows / iOS / iPadOS / Android 与自托管单容器服务端无缝双向增量同步。"
        actions={
          <Button variant="primary" size="sm" disabled={syncing} onClick={() => void onSync()}>
            <RefreshCw className={`size-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "同步中..." : "立即双向同步"}
          </Button>
        }
      />

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Cloud className="size-4 text-teal-300" /> 私有同步服务器（forge-server）
          </span>
          <span className="font-mono-num text-[11px] text-zinc-500">
            设备节点：{data.settings.nodeId} · 游标：{data.settings.lastSyncedHlc || "未同步"}
          </span>
        </div>
        <form onSubmit={saveSync} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField label="同步服务器地址" value={syncUrl} onChange={setSyncUrl} placeholder="https://forge.areasong.top" />
          <InputField label="Bearer 令牌 (FORGE_SYNC_TOKEN)" type="password" value={syncToken} onChange={setSyncToken} />
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" variant="secondary" size="sm">
              <Save className="size-3.5" /> 保存同步配置
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">全量本地数据导出与 LWW 幂等恢复</h3>
          <Button variant="secondary" size="sm" onClick={() => void handleExportJson()}>
            <Download className="size-3.5 text-teal-300" /> 导出 JSON 备份
          </Button>
        </div>
        <textarea
          rows={4}
          value={importJson}
          onChange={(e) => setImportJson(e.target.value)}
          placeholder="粘贴导出的 JSON 备份内容，按 HLC/LWW 规则无损合并恢复（不会覆盖较新记录）..."
          className="w-full rounded-xl border border-white/10 bg-black/40 p-3 font-mono-num text-xs text-zinc-200"
        />
        <div className="flex justify-end">
          <Button variant="primary" size="sm" disabled={!importJson.trim()} onClick={() => void handleImportJson()}>
            <Upload className="size-3.5" /> 合并导入备份
          </Button>
        </div>
      </Card>
    </div>
  );
}
