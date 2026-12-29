import { useCallback, useEffect, useState } from "react";
import { runBidirectionalSync } from "../bridge/sync-client";
import { forgeApi } from "../bridge/transport";
import type { BootstrapPayload, DeviceTier, InsightsSummary, NavTab } from "../types/domain";
import { computeElapsedSecs, resolveDeviceTier } from "../utils/format";

export function useForgeApp() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [insights, setInsights] = useState<InsightsSummary | null>(null);
  const [tab, setTab] = useState<NavTab>("today");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [miniMode, setMiniMode] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [tier, setTier] = useState<DeviceTier>(() =>
    typeof window !== "undefined" ? resolveDeviceTier(window.innerWidth) : "desktop",
  );

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const boot = await forgeApi.bootstrap();
      setData(boot);
      setElapsedSecs(computeElapsedSecs(boot.activeFocus));
      setError(null);
      const summary = await forgeApi.getInsights(boot.workspace.id);
      setInsights(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载数据失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onResize = () => setTier(resolveDeviceTier(window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const active = data?.activeFocus ?? null;
    setElapsedSecs(computeElapsedSecs(active));
    if (!active || active.status !== "running") return;
    const id = window.setInterval(() => setElapsedSecs(computeElapsedSecs(active)), 1000);
    return () => window.clearInterval(id);
  }, [data?.activeFocus]);

  const toggleMiniMode = useCallback(async () => {
    const next = !miniMode;
    setMiniMode(next);
    await forgeApi.toggleMiniWindow(next).catch(() => undefined);
  }, [miniMode]);

  const syncNow = useCallback(async () => {
    if (!data) return;
    setSyncing(true);
    try {
      const out = await runBidirectionalSync(data.settings);
      await refresh();
      notify(`同步完成：上传 ${out.pushed} 条，拉取 ${out.pulled} 条`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "同步失败");
    } finally {
      setSyncing(false);
    }
  }, [data, notify, refresh]);

  return {
    data,
    insights,
    tab,
    setTab,
    loading,
    error,
    toast,
    notify,
    syncing,
    syncNow,
    miniMode,
    toggleMiniMode,
    paletteOpen,
    setPaletteOpen,
    elapsedSecs,
    tier,
    refresh,
  };
}
