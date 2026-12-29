import { forgeApi } from "./bridge/transport";
import { Button } from "./components/common/Primitives";
import { AppShell } from "./components/shell/AppShell";
import { CommandPalette } from "./components/shell/CommandPalette";
import { MiniTimerOverlay } from "./components/shell/MiniTimerOverlay";
import { useForgeApp } from "./state/use-forge-store";
import { FocusView } from "./views/FocusView";
import { InsightsView } from "./views/InsightsView";
import { SettingsView } from "./views/SettingsView";
import { TodayView } from "./views/TodayView";
import { VaultView } from "./views/VaultView";

export function App() {
  const app = useForgeApp();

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

  async function handleStartFocus(subjectId: string, taskId: string | null, mins: number) {
    if (!app.data) return;
    await forgeApi.startFocus({
      workspaceId: app.data.workspace.id,
      subjectId,
      taskId,
      goalMinutes: mins,
    });
    await app.refresh();
    app.setTab("focus");
    app.notify("已带入专注秒表");
  }

  if (app.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070b0e] text-sm text-zinc-400">
        正在初始化本地 SQLite 引擎...
      </div>
    );
  }

  if (app.error || !app.data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#070b0e] p-6 text-center">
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
          if (first) void handleStartFocus(first, null, 45);
        }}
        onPauseResume={() => void handlePauseResume()}
        onGoComplete={() => {
          void app.toggleMiniMode();
          app.setTab("focus");
        }}
      />
    );
  }

  return (
    <>
      <AppShell
        data={app.data}
        tab={app.tab}
        tier={app.tier}
        elapsedSecs={app.elapsedSecs}
        syncing={app.syncing}
        toast={app.toast}
        onSelectTab={app.setTab}
        onOpenPalette={() => app.setPaletteOpen(true)}
        onToggleMini={() => void app.toggleMiniMode()}
        onPauseResume={() => void handlePauseResume()}
        onSync={() => void app.syncNow()}
      >
        {app.tab === "today" ? (
          <TodayView
            data={app.data}
            onRefresh={app.refresh}
            onNavigate={app.setTab}
            onStartTaskFocus={handleStartFocus}
            onNotify={app.notify}
          />
        ) : null}

        {app.tab === "focus" ? (
          <FocusView
            data={app.data}
            elapsedSecs={app.elapsedSecs}
            onRefresh={app.refresh}
            onNotify={app.notify}
          />
        ) : null}

        {app.tab === "vault" ? (
          <VaultView
            data={app.data}
            tier={app.tier}
            onRefresh={app.refresh}
            onNotify={app.notify}
          />
        ) : null}

        {app.tab === "insights" ? (
          <InsightsView
            data={app.data}
            insights={app.insights}
            onRefresh={app.refresh}
            onNotify={app.notify}
          />
        ) : null}

        {app.tab === "settings" ? (
          <SettingsView
            data={app.data}
            syncing={app.syncing}
            onSync={app.syncNow}
            onRefresh={app.refresh}
            onNotify={app.notify}
          />
        ) : null}
      </AppShell>

      <CommandPalette
        open={app.paletteOpen}
        subjects={app.data.subjects}
        onClose={() => app.setPaletteOpen(false)}
        onSelectTab={app.setTab}
        onQuickStartSubject={(sid) => void handleStartFocus(sid, null, 45)}
      />
    </>
  );
}
