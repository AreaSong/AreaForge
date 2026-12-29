import { useCallback, useEffect, useState } from "react";
import { runBidirectionalSync } from "../bridge/sync-client";
import { ApiHttpError, forgeApi, isTauriRuntime, setWebSyncToken } from "../bridge/transport";
import { getRouteLabel, normalizeRoutePath } from "../navigation/routes";
import type { BootstrapPayload, DeviceTier, InsightsSummary } from "../types/domain";
import { computeElapsedSecs, resolveDeviceTier } from "../utils/format";

export type OverlayWindowId = "confirmations" | "ai" | "rescue" | "quickCreate";

export function useForgeApp() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [insights, setInsights] = useState<InsightsSummary | null>(null);
  const [route, setRouteState] = useState<string>(() =>
    typeof window !== "undefined" ? normalizeRoutePath(window.location.hash || window.location.pathname) : "/today",
  );
  const [previousRoute, setPreviousRoute] = useState<{ path: string; label: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [authLocked, setAuthLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [miniMode, setMiniMode] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [statusLightOpen, setStatusLightOpen] = useState(false);
  const [openOverlay, setOpenOverlay] = useState<OverlayWindowId | null>(null);
  const [minimizedWindows, setMinimizedWindows] = useState<OverlayWindowId[]>([]);
  const [islandSwapped, setIslandSwapped] = useState(false);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [tier, setTier] = useState<DeviceTier>(() =>
    typeof window !== "undefined" ? resolveDeviceTier(window.innerWidth) : "desktop",
  );

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const navigate = useCallback(
    (nextPath: string) => {
      const normalized = normalizeRoutePath(nextPath);
      setRouteState((cur) => {
        if (cur !== normalized) {
          setPreviousRoute({ path: cur, label: getRouteLabel(cur) });
          if (typeof window !== "undefined") {
            window.location.hash = normalized;
          }
        }
        return normalized;
      });
    },
    [],
  );

  const refresh = useCallback(async () => {
    try {
      const boot = await forgeApi.bootstrap();
      setData(boot);
      setElapsedSecs(computeElapsedSecs(boot.activeFocus));
      setAuthLocked(false);
      setError(null);
      const summary = await forgeApi.getInsights(boot.workspace.id);
      setInsights(summary);
    } catch (err) {
      if (!isTauriRuntime() && err instanceof ApiHttpError && err.status === 401) {
        setAuthLocked(true);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "加载数据失败");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const lockWebSession = useCallback(() => {
    if (isTauriRuntime()) return;
    setWebSyncToken("");
    setData(null);
    setInsights(null);
    setAuthLocked(true);
    setError(null);
    notify("已锁定当前浏览器会话");
  }, [notify]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onResize = () => setTier(resolveDeviceTier(window.innerWidth));
    const onHash = () => setRouteState(normalizeRoutePath(window.location.hash || "/today"));
    window.addEventListener("resize", onResize);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
        setStatusLightOpen(false);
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

  const openWindow = useCallback((id: OverlayWindowId) => {
    setMinimizedWindows((list) => list.filter((x) => x !== id));
    setOpenOverlay(id);
  }, []);

  const minimizeWindow = useCallback((id: OverlayWindowId) => {
    setOpenOverlay((cur) => (cur === id ? null : cur));
    setMinimizedWindows((list) => (list.includes(id) ? list : [...list, id]));
  }, []);

  const closeWindow = useCallback((id: OverlayWindowId) => {
    setOpenOverlay((cur) => (cur === id ? null : cur));
    setMinimizedWindows((list) => list.filter((x) => x !== id));
  }, []);

  return {
    data,
    insights,
    route,
    navigate,
    previousRoute,
    loading,
    authLocked,
    lockWebSession,
    error,
    toast,
    notify,
    syncing,
    syncNow,
    miniMode,
    toggleMiniMode,
    paletteOpen,
    setPaletteOpen,
    statusLightOpen,
    setStatusLightOpen,
    openOverlay,
    minimizedWindows,
    openWindow,
    minimizeWindow,
    closeWindow,
    islandSwapped,
    setIslandSwapped,
    elapsedSecs,
    tier,
    refresh,
  };
}
