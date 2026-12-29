import type { AppSettings, SyncApplyReport, SyncBatch } from "../types/domain";
import { forgeApi, isTauriRuntime } from "./transport";

export interface SyncRunOutcome {
  pushed: number;
  pulled: number;
  latestHlc: string;
}

/**
 * 在 Tauri Local-First 模式下与自托管 forge-server 执行单次往返双向增量同步；
 * 在纯 Web 浏览器模式下直接刷新服务端最新快照。
 */
export async function runBidirectionalSync(settings: AppSettings): Promise<SyncRunOutcome> {
  if (!isTauriRuntime()) {
    const boot = await forgeApi.bootstrap();
    return { pushed: 0, pulled: 0, latestHlc: boot.settings.lastHlc };
  }
  const baseUrl = settings.syncServerUrl.trim().replace(/\/$/, "");
  if (!baseUrl) {
    throw new Error("请先在设置中填写自托管同步服务器地址（例如 https://forge.areasong.top）");
  }

  const localDelta = await forgeApi.exportSyncChanges(settings.lastSyncedHlc);
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (settings.syncToken.trim()) {
    headers.Authorization = `Bearer ${settings.syncToken.trim()}`;
  }

  const response = await fetch(`${baseUrl}/api/sync`, {
    method: "POST",
    headers,
    body: JSON.stringify(localDelta),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body?.error ?? `同步服务返回错误 (${response.status})`);
  }

  const data = (await response.json()) as {
    applied: SyncApplyReport;
    remoteChanges: SyncBatch;
  };
  const localApply = await forgeApi.applySyncChanges(data.remoteChanges);
  return {
    pushed: localDelta.records.length,
    pulled: localApply.applied,
    latestHlc: localApply.latestHlc,
  };
}
