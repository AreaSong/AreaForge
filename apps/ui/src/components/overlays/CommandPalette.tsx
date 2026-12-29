import {
  AlertTriangle,
  BookOpen,
  CalendarCheck2,
  CheckSquare,
  FileCheck2,
  Flame,
  GitBranch,
  Route,
  Search,
  Settings,
  Sparkles,
  Timer,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { OverlayWindowId } from "../../state/use-forge-store";
import type { Subject } from "../../types/domain";

interface CommandPaletteProps {
  open: boolean;
  subjects: Subject[];
  onClose: () => void;
  onNavigate: (path: string) => void;
  onOpenOverlay: (id: OverlayWindowId) => void;
  onQuickStartSubject: (subjectId: string) => void;
}

export function CommandPalette({
  open,
  subjects,
  onClose,
  onNavigate,
  onOpenOverlay,
  onQuickStartSubject,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const base = [
      { id: "go-focus", label: "前往：开始学习（专注秒表）", icon: Timer, action: () => onNavigate("/focus") },
      { id: "go-today", label: "前往：今日行动中心", icon: CalendarCheck2, action: () => onNavigate("/today") },
      { id: "go-know", label: "前往：知识概览（艾宾浩斯与雷达）", icon: BookOpen, action: () => onNavigate("/knowledge") },
      { id: "go-canvas", label: "前往：全域关联图谱画布", icon: GitBranch, action: () => onNavigate("/knowledge/canvas") },
      { id: "go-test", label: "前往：检验中心（专项复测与模考）", icon: FileCheck2, action: () => onNavigate("/test") },
      { id: "go-road", label: "前往：路线总览与投入安排", icon: Route, action: () => onNavigate("/roadmap") },
      { id: "go-daily", label: "前往：晚间复盘收口", icon: Route, action: () => onNavigate("/roadmap/reviews/daily") },
      { id: "go-settings", label: "前往：设置与多端同步", icon: Settings, action: () => onNavigate("/settings") },
      { id: "tool-confirm", label: "打开：统一确认中心", icon: CheckSquare, action: () => onOpenOverlay("confirmations") },
      { id: "tool-ai", label: "打开：AI 督战草稿助手", icon: Sparkles, action: () => onOpenOverlay("ai") },
      { id: "tool-rescue", label: "打开：我学不下去了（心态救援）", icon: AlertTriangle, action: () => onOpenOverlay("rescue") },
      ...subjects.map((s) => ({
        id: `start-${s.id}`,
        label: `立即专注：${s.name}（45 分钟专项）`,
        icon: Flame,
        action: () => onQuickStartSubject(s.id),
      })),
    ];
    const q = query.trim().toLowerCase();
    return q ? base.filter((i) => i.label.toLowerCase().includes(q)) : base;
  }, [query, subjects, onNavigate, onOpenOverlay, onQuickStartSubject]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="forge-glass w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
          <Search className="size-4 text-teal-300" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索模块、工具窗口或科目快速启程..."
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-400">ESC</kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  setQuery("");
                  onClose();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs text-zinc-200 hover:bg-teal-400/15 hover:text-white cursor-pointer"
              >
                <Icon className="size-4 text-teal-300 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-zinc-500">没有匹配的快捷动作</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
