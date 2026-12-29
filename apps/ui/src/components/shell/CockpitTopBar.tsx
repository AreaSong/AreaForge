import {
  Activity,
  AlertTriangle,
  CheckSquare,
  Minimize2,
  Plus,
  Sparkles,
} from "lucide-react";
import type { OverlayWindowId } from "../../state/use-forge-store";
import type { BootstrapPayload, DeviceTier } from "../../types/domain";
import { DynamicIsland } from "./DynamicIsland";

interface CockpitTopBarProps {
  data: BootstrapPayload;
  tier: DeviceTier;
  elapsedSecs: number;
  islandSwapped: boolean;
  pendingConfirmations: number;
  onToggleSwap: () => void;
  onToggleStatusLight: () => void;
  onOpenPalette: () => void;
  onOpenOverlay: (id: OverlayWindowId) => void;
  onToggleMini: () => void;
  onNavigate: (path: string) => void;
  onPauseResume: () => void;
}

export function CockpitTopBar({
  data,
  tier,
  elapsedSecs,
  islandSwapped,
  pendingConfirmations,
  onToggleSwap,
  onToggleStatusLight,
  onOpenPalette,
  onOpenOverlay,
  onToggleMini,
  onNavigate,
  onPauseResume,
}: CockpitTopBarProps) {
  const statusSummary =
    data.dueCardIds.length > 0
      ? `${data.dueCardIds.length} 项待复习`
      : pendingConfirmations > 0
        ? `${pendingConfirmations} 项待确认`
        : "当前无到期项";

  return (
    <header className="safe-top sticky top-0 z-30 flex h-13 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#080b0f]/90 px-3 sm:px-4 backdrop-blur-md">
      {/* Left: 今日状态 5维概览胶囊 */}
      <div className="flex items-center gap-2 min-w-0">
        {tier === "mobile" ? (
          <img src="/brand/areaforge-logo-symbol.svg" alt="AreaForge" className="size-5 shrink-0" />
        ) : null}
        <button
          type="button"
          onClick={onToggleStatusLight}
          title={`今日状态：${statusSummary}`}
          className="inline-flex h-8 min-w-0 items-center gap-1.5 sm:gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-2 sm:px-2.5 text-xs text-zinc-200 hover:bg-white/[0.07] cursor-pointer"
        >
          <Activity className={`size-3.5 shrink-0 ${data.dueCardIds.length > 0 ? "text-amber-300" : "text-teal-300"}`} />
          <span className="hidden sm:inline shrink-0 font-medium">今日状态</span>
          <span className="hidden lg:inline truncate max-w-[120px] text-zinc-500">{statusSummary}</span>
        </button>
      </div>

      {/* Center: Dynamic Island + Satellite Bubble */}
      <DynamicIsland
        data={data}
        elapsedSecs={elapsedSecs}
        swapped={islandSwapped}
        onToggleSwap={onToggleSwap}
        onOpenPalette={onOpenPalette}
        onNavigate={onNavigate}
        onPauseResume={onPauseResume}
      />

      {/* Right: 4 Global Cockpit Tool Buttons (labeled on desktop, compact icons below lg) + Mini-Timer */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onOpenOverlay("confirmations")}
          title="确认中心（待裁决报告与草稿）"
          className="relative flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 lg:px-2.5 text-xs text-zinc-200 hover:border-amber-400/35 hover:bg-white/[0.07] hover:text-white cursor-pointer"
        >
          <CheckSquare className="size-3.5 text-amber-300 shrink-0" />
          <span className="hidden lg:inline">确认</span>
          {pendingConfirmations > 0 ? (
            <span className="rounded-full bg-amber-400/25 px-1.5 font-mono-num text-[10px] font-bold text-amber-200">
              {pendingConfirmations}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => onOpenOverlay("ai")}
          title="AI 助手（白名单上下文预览草稿）"
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 xl:px-2.5 text-xs text-zinc-200 hover:border-teal-400/40 hover:bg-white/[0.07] hover:text-teal-200 cursor-pointer"
        >
          <Sparkles className="size-3.5 text-teal-300 shrink-0" />
          <span className="hidden xl:inline">AI 助手</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenOverlay("rescue")}
          title="我学不下去了（心态应急与 5 分钟重启）"
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 lg:px-2.5 text-xs text-zinc-200 hover:border-rose-400/40 hover:bg-white/[0.07] hover:text-rose-200 cursor-pointer"
        >
          <AlertTriangle className="size-3.5 text-amber-300 shrink-0" />
          <span className="hidden lg:inline">我学不下去了</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenOverlay("quickCreate")}
          title="快捷创建（任务 / 考纲 / 卡片 / 错题 / 资料）"
          className="flex size-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-200 hover:border-teal-400/40 hover:bg-white/[0.07] hover:text-white cursor-pointer"
        >
          <Plus className="size-4" />
        </button>

        {tier !== "mobile" ? (
          <button
            type="button"
            onClick={onToggleMini}
            title="置顶迷你秒表小窗"
            className="hidden sm:flex size-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-teal-200 cursor-pointer"
          >
            <Minimize2 className="size-3.5" />
          </button>
        ) : null}
      </div>
    </header>
  );
}
