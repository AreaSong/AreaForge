import { useEffect, useState } from "react";
import { forgeApi } from "./bridge/transport";
import { maybeSendForegroundReminder } from "./utils/notifications";
import { Button } from "./components/common/Primitives";
import { CommandPalette } from "./components/overlays/CommandPalette";
import { ConfirmationWindow } from "./components/overlays/ConfirmationWindow";
import { FocusConflictModal, type PendingFocusRequest } from "./components/overlays/FocusConflictModal";
import { GlobalAiModal } from "./components/overlays/GlobalAiModal";
import { QuickCreateModal } from "./components/overlays/QuickCreateModal";
import { RescueModal } from "./components/overlays/RescueModal";
import { StatusLightPopover } from "./components/overlays/StatusLightPopover";
import { AppShell } from "./components/shell/AppShell";
import { MiniTimerOverlay } from "./components/shell/MiniTimerOverlay";
import { resolveWorkbench } from "./navigation/routes";
import { useForgeApp } from "./state/use-forge-store";
import { useUiPrefs } from "./state/use-ui-prefs";
import { LoginUnlockScreen } from "./views/auth/LoginUnlockScreen";
import { FocusWorkbench } from "./views/focus/FocusWorkbench";
import { KnowledgeHub } from "./views/knowledge/KnowledgeHub";
import { RoadmapHub } from "./views/roadmap/RoadmapHub";
import { SettingsHub } from "./views/settings/SettingsHub";
import { TestHub } from "./views/test/TestHub";
import { TodayWorkbench } from "./views/today/TodayWorkbench";

export function App() {
  const app = useForgeApp();
  const { prefs, updatePrefs } = useUiPrefs();
  const [conflictReq, setConflictReq] = useState<PendingFocusRequest | null>(null);

  useEffect(() => {
    if (!app.data) return;
    maybeSendForegroundReminder(app.data, prefs, app.navigate);
  }, [app.data, prefs, app.navigate]);

  async function handlePauseResume() {
    const active = app.data?.activeFocus;
    if (!active) return;
    if (active.status === "running") {
      await forgeApi.pauseFocus(active.id);
    } else {
      await forgeApi.resumeFocus(active.id);
    }
    await app.refresh();
  }

  async function startFocusDirect(subjectId: string, taskId: string | null, mins: number) {
    if (!app.data) return;
    await forgeApi.startFocus({
      workspaceId: app.data.workspace.id,
      subjectId,
      taskId,
      mode: mins === 25 ? "pomo25" : mins === 45 ? "spec45" : "flow",
      goalMinutes: mins,
    });
    await app.refresh();
    app.navigate("/focus");
    app.notify(`已启动 ${mins} 分钟专注计时`);
  }

  async function handleStartFocus(subjectId: string, taskId: string | null, mins: number, label?: string) {
    if (!app.data) return;
    if (app.data.activeFocus) {
      setConflictReq({ subjectId, taskId, mins, label });
      return;
    }
    await startFocusDirect(subjectId, taskId, mins);
  }

  async function handleCancelAndSwitch(req: PendingFocusRequest) {
    const active = app.data?.activeFocus;
    if (active) {
      await forgeApi.cancelFocus(active.id);
    }
    setConflictReq(null);
    await startFocusDirect(req.subjectId, req.taskId, req.mins);
  }

  if (app.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080b0f] text-sm text-zinc-400">
        正在初始化本地 SQLite WAL 引擎...
      </div>
    );
  }

  if (app.authLocked) {
    return (
      <LoginUnlockScreen
        initialError={app.error}
        onUnlock={async () => {
          await forgeApi.bootstrap();
          await app.refresh();
        }}
      />
    );
  }

  if (app.error || !app.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#080b0f] p-6 text-center">
        <p className="text-sm text-rose-300">{app.error ?? "无法读取工作区数据"}</p>
        <Button variant="primary" onClick={() => void app.refresh()}>
          重新连接
        </Button>
      </div>
    );
  }

  if (app.miniMode) {
    return (
      <MiniTimerOverlay
        activeFocus={app.data.activeFocus}
        elapsedSecs={app.elapsedSecs}
        subjects={app.data.subjects}
        onExpand={() => void app.toggleMiniMode()}
        onStartDefault={() => {
          const first = app.data?.subjects[0]?.id;
          if (first) void handleStartFocus(first, null, 25);
        }}
        onPauseResume={() => void handlePauseResume()}
        onGoComplete={() => {
          void app.toggleMiniMode();
          app.navigate("/focus");
        }}
      />
    );
  }

  const wb = resolveWorkbench(app.route);

  return (
    <>
      <AppShell
        data={app.data}
        route={app.route}
        previousRoute={app.previousRoute}
        tier={app.tier}
        prefs={prefs}
        elapsedSecs={app.elapsedSecs}
        syncing={app.syncing}
        toast={app.toast}
        islandSwapped={app.islandSwapped}
        minimizedWindows={app.minimizedWindows}
        onNavigate={app.navigate}
        onToggleSidebar={() => updatePrefs({ sidebarCollapsed: !prefs.sidebarCollapsed })}
        onToggleSecondary={() => updatePrefs({ secondaryCollapsed: !prefs.secondaryCollapsed })}
        onToggleSwap={() => app.setIslandSwapped((v) => !v)}
        onToggleStatusLight={() => app.setStatusLightOpen((v) => !v)}
        onOpenPalette={() => app.setPaletteOpen(true)}
        onOpenOverlay={app.openWindow}
        onRestoreWindow={app.openWindow}
        onCloseWindow={app.closeWindow}
        onToggleMini={() => void app.toggleMiniMode()}
        onPauseResume={() => void handlePauseResume()}
        onSync={() => void app.syncNow()}
        onLockSession={app.lockWebSession}
      >
        {wb.id === "focus" ? (
          <FocusWorkbench
            data={app.data}
            insights={app.insights}
            elapsedSecs={app.elapsedSecs}
            onRefresh={app.refresh}
            onNotify={app.notify}
          />
        ) : null}

        {wb.id === "today" ? (
          <TodayWorkbench
            data={app.data}
            insights={app.insights}
            onRefresh={app.refresh}
            onNavigate={app.navigate}
            onStartTaskFocus={handleStartFocus}
            onNotify={app.notify}
          />
        ) : null}

        {wb.id === "knowledge" ? (
          <KnowledgeHub
            route={app.route}
            data={app.data}
            insights={app.insights}
            onRefresh={app.refresh}
            onNavigate={app.navigate}
            onNotify={app.notify}
          />
        ) : null}

        {wb.id === "test" ? (
          <TestHub
            route={app.route}
            data={app.data}
            insights={app.insights}
            onRefresh={app.refresh}
            onNavigate={app.navigate}
            onStartTimedExam={(mins, title) => {
              const sid = app.data?.subjects[0]?.id;
              if (sid) void handleStartFocus(sid, null, mins, `限时模考：${title}`);
            }}
            onNotify={app.notify}
          />
        ) : null}

        {wb.id === "roadmap" ? (
          <RoadmapHub
            route={app.route}
            data={app.data}
            insights={app.insights}
            onRefresh={app.refresh}
            onNavigate={app.navigate}
            onNotify={app.notify}
          />
        ) : null}

        {wb.id === "settings" ? (
          <SettingsHub
            route={app.route}
            data={app.data}
            prefs={prefs}
            syncing={app.syncing}
            onUpdatePrefs={updatePrefs}
            onSync={app.syncNow}
            onRefresh={app.refresh}
            onNavigate={app.navigate}
            onNotify={app.notify}
          />
        ) : null}
      </AppShell>

      <StatusLightPopover
        open={app.statusLightOpen}
        data={app.data}
        onClose={() => app.setStatusLightOpen(false)}
        onNavigate={app.navigate}
      />

      <ConfirmationWindow
        open={app.openOverlay === "confirmations"}
        data={app.data}
        onMinimize={() => app.minimizeWindow("confirmations")}
        onClose={() => app.closeWindow("confirmations")}
        onRefresh={app.refresh}
        onNotify={app.notify}
      />

      <GlobalAiModal
        open={app.openOverlay === "ai"}
        data={app.data}
        localAuthorized={prefs.localAiAuthorized}
        onMinimize={() => app.minimizeWindow("ai")}
        onClose={() => app.closeWindow("ai")}
        onRefresh={app.refresh}
        onNotify={app.notify}
      />

      <RescueModal
        open={app.openOverlay === "rescue"}
        data={app.data}
        onClose={() => app.closeWindow("rescue")}
        onStartFiveMin={async () => {
          const first = app.data?.subjects[0]?.id;
          if (first) await handleStartFocus(first, null, 5);
        }}
        onRefresh={app.refresh}
        onNavigate={app.navigate}
        onNotify={app.notify}
      />

      <QuickCreateModal
        open={app.openOverlay === "quickCreate"}
        data={app.data}
        onClose={() => app.closeWindow("quickCreate")}
        onRefresh={app.refresh}
        onNotify={app.notify}
      />

      <CommandPalette
        open={app.paletteOpen}
        subjects={app.data.subjects}
        onClose={() => app.setPaletteOpen(false)}
        onNavigate={app.navigate}
        onOpenOverlay={app.openWindow}
        onQuickStartSubject={(sid) => void handleStartFocus(sid, null, 45)}
      />

      <FocusConflictModal
        activeFocus={app.data.activeFocus}
        elapsedSecs={app.elapsedSecs}
        subjects={app.data.subjects}
        pendingRequest={conflictReq}
        onClose={() => setConflictReq(null)}
        onGoCurrentFocus={() => {
          setConflictReq(null);
          app.navigate("/focus");
        }}
        onCancelAndSwitch={handleCancelAndSwitch}
      />
    </>
  );
}
