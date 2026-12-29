import { AlertTriangle, ArrowLeft, Monitor, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { isTauriRuntime } from "../../bridge/transport";
import type { OverlayWindowId } from "../../state/use-forge-store";

const DOCK_LABELS: Record<OverlayWindowId, string> = {
  confirmations: "确认中心",
  ai: "AI 助手",
  rescue: "心态救援",
  quickCreate: "快捷创建",
};

interface IdeStatusBarProps {
  deviceLabel: string;
  nodeId: string;
  previousRoute: { path: string; label: string } | null;
  minimizedWindows: OverlayWindowId[];
  pendingConfirmations: number;
  syncing: boolean;
  onNavigate: (path: string) => void;
  onRestoreWindow: (id: OverlayWindowId) => void;
  onCloseWindow: (id: OverlayWindowId) => void;
  onSync: () => void;
}

export function IdeStatusBar({
  deviceLabel,
  nodeId,
  previousRoute,
  minimizedWindows,
  pendingConfirmations,
  syncing,
  onNavigate,
  onRestoreWindow,
  onCloseWindow,
  onSync,
}: IdeStatusBarProps) {
  const [clock, setClock] = useState(() => formatClockNow());

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClockNow()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <footer className="hidden md:flex h-8 shrink-0 items-center justify-between gap-3 border-t border-white/[0.08] bg-[var(--af-surface-panel)] px-3 text-[11px] text-zinc-400 select-none">
      {/* Left: Device identity + Previous Page Return Chain */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onNavigate("/settings/data")}
          title={`本机节点 ${nodeId}（${isTauriRuntime() ? "本地 SQLite 原生模式" : "Web 直连模式"}）`}
          className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-teal-300 cursor-pointer"
        >
          <Monitor className="size-3 text-teal-400" />
          <span>本机 · {deviceLabel}</span>
        </button>

        {previousRoute ? (
          <button
            type="button"
            onClick={() => onNavigate(previousRoute.path)}
            className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-200 cursor-pointer truncate"
          >
            <ArrowLeft className="size-3 shrink-0" />
            <span className="truncate">刚才：{previousRoute.label}</span>
          </button>
        ) : null}
      </div>

      {/* Center: Minimized Floating Window Dock */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {minimizedWindows.map((winId) => (
          <div
            key={winId}
            className="inline-flex items-center gap-1 rounded-md border border-teal-400/25 bg-teal-400/10 px-2 py-0.5 text-teal-100"
          >
            <button
              type="button"
              onClick={() => onRestoreWindow(winId)}
              className="hover:underline cursor-pointer"
            >
              {DOCK_LABELS[winId]}
              {winId === "confirmations" && pendingConfirmations > 0 ? ` (${pendingConfirmations})` : ""}
            </button>
            <button
              type="button"
              onClick={() => onCloseWindow(winId)}
              className="text-teal-300/70 hover:text-white cursor-pointer"
              title="关闭后台窗口"
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Right: Pending Alerts + Sync Status + Real-Time Tabular Clock */}
      <div className="flex items-center gap-3 shrink-0">
        {pendingConfirmations > 0 ? (
          <button
            type="button"
            onClick={() => onRestoreWindow("confirmations")}
            title="查看待裁决项"
            className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer font-mono-num"
          >
            <AlertTriangle className="size-3" />
            <span>{pendingConfirmations}</span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={onSync}
          className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer"
        >
          <RefreshCw className={`size-3 ${syncing ? "animate-spin" : ""}`} />
          <span>{syncing ? "同步中" : "已同步"}</span>
        </button>
        <span className="font-mono-num text-zinc-500">{clock}</span>
      </div>
    </footer>
  );
}

function formatClockNow(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}
