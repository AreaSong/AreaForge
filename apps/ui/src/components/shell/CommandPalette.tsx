import { BookOpen, Compass, Flame, LineChart, Search, Settings, Timer } from "lucide-react";
import { useMemo, useState } from "react";
import type { NavTab, Subject } from "../../types/domain";

interface CommandPaletteProps {
  open: boolean;
  subjects: Subject[];
  onClose: () => void;
  onSelectTab: (tab: NavTab) => void;
  onQuickStartSubject: (subjectId: string) => void;
}

export function CommandPalette({
  open,
  subjects,
  onClose,
  onSelectTab,
  onQuickStartSubject,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const base = [
      { id: "nav-today", label: "前往：今日行动", icon: Compass, action: () => onSelectTab("today") },
      { id: "nav-focus", label: "前往：专注秒表", icon: Timer, action: () => onSelectTab("focus") },
      { id: "nav-vault", label: "前往：考纲·闪卡·错题库", icon: BookOpen, action: () => onSelectTab("vault") },
      { id: "nav-insights", label: "前往：模考与趋势洞察", icon: LineChart, action: () => onSelectTab("insights") },
      { id: "nav-settings", label: "前往：多端同步与设置", icon: Settings, action: () => onSelectTab("settings") },
      ...subjects.map((s) => ({
        id: `start-${s.id}`,
        label: `立即专注：${s.name}（45 分钟）`,
        icon: Flame,
        action: () => onQuickStartSubject(s.id),
      })),
    ];
    const q = query.trim().toLowerCase();
    return q ? base.filter((i) => i.label.toLowerCase().includes(q)) : base;
  }, [query, subjects, onSelectTab, onQuickStartSubject]);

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
            placeholder="输入模块名或科目名快速触发..."
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-400">ESC</kbd>
        </div>
        <div className="max-h-72 overflow-y-auto p-2">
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
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-teal-400/15 hover:text-white cursor-pointer"
              >
                <Icon className="size-4 text-teal-300" />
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
