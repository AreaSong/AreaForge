import { Activity, Database, HardDrive, RefreshCw, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { forgeApi, isTauriRuntime } from "../../bridge/transport";
import { Badge, Button, Card, KpiTile, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, SystemDiagnostics, SystemHealthInfo } from "../../types/domain";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SystemDiagnosticsSection({
  data,
  onNotify,
}: {
  data: BootstrapPayload;
  onNotify: (msg: string) => void;
}) {
  const [diag, setDiag] = useState<SystemDiagnostics | null>(null);
  const [health, setHealth] = useState<SystemHealthInfo | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const probe = useCallback(async () => {
    setLoading(true);
    const t0 = performance.now();
    try {
      const [h, d] = await Promise.all([
        forgeApi.getSystemHealth(),
        forgeApi.getSystemDiagnostics(data.workspace.id),
      ]);
      setHealth(h);
      setDiag(d);
      setLatencyMs(Math.max(1, Math.round(performance.now() - t0)));
    } finally {
      setLoading(false);
    }
  }, [data.workspace.id]);

  useEffect(() => {
    void probe();
  }, [probe]);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="SETTINGS / SYSTEM & UPDATES · 系统运行态与诊断"
        title="SQLite WAL 引擎诊断 · 同步日志计数 · 安全运行基线"
        subtitle="实时查看本地/自托管服务端健康探活、数据库占用、附件存储与 14 张核心业务表的活跃/归档分布。"
        actions={
          <Button
            variant="primary"
            size="sm"
            disabled={loading}
            onClick={async () => {
              await probe();
              onNotify("已完成系统健康与数据库诊断刷新");
            }}
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> 重新探活
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiTile
          label="服务探活"
          value={health?.ok ? "正常" : "检测中"}
          tone="text-emerald-300"
          hint={latencyMs ? `响应 ${latencyMs} ms` : undefined}
        />
        <KpiTile
          label="SQLite 库体积"
          value={diag ? formatBytes(diag.dbSizeBytes) : "-"}
          hint={diag ? `模式 ${diag.journalMode.toUpperCase()}` : undefined}
        />
        <KpiTile
          label="HLC 同步日志"
          value={diag?.oplogCount ?? 0}
          unit="条"
          tone="text-teal-300"
        />
        <KpiTile
          label="私有 SHA-256 附件"
          value={diag?.attachmentCount ?? 0}
          unit="个"
          hint={diag ? formatBytes(diag.attachmentBytes) : undefined}
        />
      </div>

      <Card className="space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Activity className="size-4 text-teal-300" /> 运行环境与版本信息
          </span>
          <Badge tone="emerald">
            <ShieldCheck className="size-3" /> {isTauriRuntime() ? "Tauri v2 原生离线宿主" : "Axum Web PWA 自托管模式"}
          </Badge>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-zinc-400 font-mono-num">
          <div className="forge-tile rounded-xl p-2.5">
            内核版本：v{diag?.version ?? health?.version ?? "2.0.0"} · 引擎：{health?.storage ?? "sqlite-wal"}
          </div>
          <div className="forge-tile rounded-xl p-2.5">
            设备节点：{diag?.nodeId ?? data.settings.nodeId}
          </div>
          <div className="forge-tile rounded-xl p-2.5 truncate">
            最新本地 HLC：{diag?.lastHlc || "尚未写入"}
          </div>
          <div className="forge-tile rounded-xl p-2.5 truncate">
            上次同步游标：{diag?.lastSyncedHlc || "未执行云端同步"}
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Database className="size-4 text-sky-300" /> 当前工作区各表数据量明细
          </span>
          <span className="flex items-center gap-1 text-[11px] text-zinc-500">
            <HardDrive className="size-3" /> 软删除数据支持在对应工作台一键恢复
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] text-zinc-500">
                <th className="py-2 pr-3 font-medium">数据实体</th>
                <th className="py-2 px-3 font-medium">SQLite 表名</th>
                <th className="py-2 px-3 font-medium text-right">活跃记录</th>
                <th className="py-2 pl-3 font-medium text-right">已归档记录</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {(diag?.tables ?? []).map((row) => (
                <tr key={row.table}>
                  <td className="py-2 pr-3 text-zinc-200 font-medium">{row.label}</td>
                  <td className="py-2 px-3 font-mono-num text-[11px] text-zinc-500">{row.table}</td>
                  <td className="py-2 px-3 text-right font-mono-num text-teal-200">{row.active}</td>
                  <td className="py-2 pl-3 text-right font-mono-num text-zinc-400">{row.archived}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
