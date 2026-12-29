import {
  Clock,
  Flame,
  History,
  Infinity as InfinityIcon,
  ListTodo,
  Minus,
  Plus,
  Target,
  TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusSession, InsightsSummary, StudyTask, Subject } from "../../types/domain";
import { formatMinutesBrief } from "../../utils/format";

export const FOCUS_DURATION_PRESETS: Array<{ label: string; value: number; mode: string }> = [
  { label: "自由心流", value: 0, mode: "flow" },
  { label: "25m 番茄", value: 25, mode: "pomo25" },
  { label: "45m 专项", value: 45, mode: "spec45" },
  { label: "60m 强化", value: 60, mode: "deep60" },
  { label: "90m 深度", value: 90, mode: "deep90" },
];

function useAnimatedMinutes(targetMinutes: number): number {
  const [display, setDisplay] = useState(targetMinutes);
  const prevRef = useRef(targetMinutes);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = targetMinutes;
    if (startVal === endVal) return;
    const duration = 220;
    const startTime = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(startVal + (endVal - startVal) * ease));
      if (p < 1) raf = requestAnimationFrame(tick);
      else prevRef.current = endVal;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [targetMinutes]);

  return display;
}

function formatRelativeAgo(sessions: FocusSession[], subjectId: string): string {
  const latest = sessions.find((s) => s.subjectId === subjectId && s.endedAt);
  if (!latest?.endedAt) return "本周暂无记录";
  const diffMins = Math.max(1, Math.round((Date.now() - Date.parse(latest.endedAt)) / 60_000));
  if (diffMins < 60) return `${diffMins} 分钟前`;
  const hours = Math.round(diffMins / 60);
  if (hours < 24) return `${hours} 小时前`;
  return `${Math.round(hours / 24)} 天前`;
}

interface FocusHeroDialProps {
  selectedSubject: Subject | null;
  subjectsCount: number;
  todayFocusMinutes: number;
  todaySessionsCount: number;
  streakDays: number;
  durationMinutes: number;
  onDurationChange: (mins: number) => void;
  insights: InsightsSummary | null;
  tasks: StudyTask[];
  recentSessions: FocusSession[];
}

export function FocusHeroDial({
  selectedSubject,
  subjectsCount,
  todayFocusMinutes,
  todaySessionsCount,
  streakDays,
  durationMinutes,
  onDurationChange,
  insights,
  tasks,
  recentSessions,
}: FocusHeroDialProps) {
  const accentColor = selectedSubject?.color || "#2dd4bf";
  const dialRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [clockNow, setClockNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setClockNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const animatedMins = useAnimatedMinutes(durationMinutes);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = durationMinutes <= 0 ? 0 : Math.min(durationMinutes / 120, 1);
  const strokeDashoffset = circumference - progressRatio * circumference;
  const needleAngle = durationMinutes <= 0 ? 0 : (durationMinutes / 120) * 360;

  const expectedStr =
    durationMinutes <= 0
      ? "正向心流 · 无上限"
      : `预计将在 ${new Date(clockNow.getTime() + durationMinutes * 60_000).toTimeString().slice(0, 5)} 完成`;

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (!dialRef.current) return;
      const rect = dialRef.current.getBoundingClientRect();
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = clientY - (rect.top + rect.height / 2);
      if (Math.hypot(dx, dy) < 18) return;
      let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      const stepped = Math.max(0, Math.min(120, Math.round(((deg / 360) * 120) / 5) * 5));
      onDurationChange(stepped);
    },
    [onDurationChange],
  );

  const handleMinus = () => {
    if (durationMinutes <= 0) return;
    onDurationChange(durationMinutes <= 5 ? 0 : durationMinutes - 5);
  };

  const handlePlus = () => {
    if (durationMinutes >= 180) return;
    onDurationChange(durationMinutes === 0 ? 25 : Math.min(180, durationMinutes + 5));
  };

  const todayDisplay = formatMinutesBrief(todayFocusMinutes);
  const subjInsight = selectedSubject
    ? insights?.subjectInsights.find((s) => s.subjectId === selectedSubject.id)
    : null;
  const pendingTasks = selectedSubject
    ? tasks.filter((t) => !t.completed && t.subjectId === selectedSubject.id)
    : [];

  return (
    <section className="relative flex flex-1 min-h-[32rem] flex-col items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[var(--af-surface-panel)]/70 p-4 sm:p-6 text-center select-none">
      {/* Top 3 Tinted Momentum Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs font-medium">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/25 bg-orange-500/10 px-3 py-1 text-orange-300">
          <Flame className="size-3.5 fill-current" />
          <span>连续备考 {streakDays} 天</span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-teal-300">
          <Clock className="size-3.5" />
          <span>今日已专注 {todayDisplay}</span>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-indigo-300">
          <Target className="size-3.5" />
          <span>{todaySessionsCount} 次沉淀</span>
        </div>
      </div>

      {/* Center Watch Dial + Flanking [-]/[+] Steppers */}
      <div className="my-auto flex flex-col items-center justify-center py-1">
        <div className="flex items-center justify-center gap-3 sm:gap-6">
          <button
            type="button"
            onClick={handleMinus}
            disabled={durationMinutes <= 0}
            title="减少 5 分钟 (← / -)"
            aria-label="减少 5 分钟"
            className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-400 transition-all hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <Minus className="size-4" />
          </button>

          <div
            ref={dialRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) updateFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              draggingRef.current = false;
              try {
                e.currentTarget.releasePointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onWheel={(e) => {
              e.preventDefault();
              if (e.deltaY < 0) handlePlus();
              else handleMinus();
            }}
            title="可拖动表盘外圈、滚动鼠标滚轮或点击左右按键设定专注时长"
            className="relative grid size-52 sm:size-64 lg:size-68 place-items-center rounded-full border bg-[#0d1216] transition-all duration-300 cursor-grab active:cursor-grabbing touch-none"
            style={{
              borderColor: selectedSubject ? `${accentColor}40` : "rgba(255,255,255,0.1)",
              boxShadow: selectedSubject
                ? `0 0 32px ${accentColor}1c, 0 14px 40px rgba(0,0,0,0.55)`
                : "0 14px 40px rgba(0,0,0,0.55)",
            }}
          >
            <svg className="absolute inset-0 size-full p-3.5 pointer-events-none overflow-visible" viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3.5" />

              {durationMinutes === 0 ? (
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="2.8"
                  strokeDasharray="3.5 6.5"
                  className="opacity-45"
                />
              ) : (
                <>
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="7.5"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className="origin-center -rotate-90 transition-all duration-300 opacity-25"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="3.5"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className="origin-center -rotate-90 transition-all duration-300"
                  />
                </>
              )}

              {/* 12 Inner Watch Ticks (4 cardinal ticks highlighted in glowing teal/accent) */}
              {Array.from({ length: 12 }).map((_, i) => {
                const rad = ((i * 30 - 90) * Math.PI) / 180;
                const cardinal = i % 3 === 0;
                const x1 = 50 + 34.5 * Math.cos(rad);
                const y1 = 50 + 34.5 * Math.sin(rad);
                const x2 = 50 + (cardinal ? 28.5 : 31.2) * Math.cos(rad);
                const y2 = 50 + (cardinal ? 28.5 : 31.2) * Math.sin(rad);
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={cardinal ? accentColor : "rgba(255,255,255,0.22)"}
                    strokeWidth={cardinal ? "1.6" : "0.85"}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Mechanical Needle */}
              <line
                x1="50"
                y1="50"
                x2="50"
                y2="17"
                stroke={accentColor}
                strokeWidth="1.4"
                strokeLinecap="round"
                style={{
                  transformOrigin: "50px 50px",
                  transform: `rotate(${needleAngle}deg)`,
                  opacity: durationMinutes === 0 ? 0.35 : 0.95,
                  transition: "transform 0.35s cubic-bezier(0.34, 1.4, 0.64, 1)",
                }}
              />
              <circle cx="50" cy="50" r="2.2" fill={accentColor} />
            </svg>

            {/* Center Readout */}
            <div className="relative z-10 flex flex-col items-center pointer-events-none px-2">
              {durationMinutes === 0 ? (
                <div className="flex items-center gap-1.5 text-white">
                  <InfinityIcon className="size-8 sm:size-9 text-teal-300" />
                  <span className="text-2xl sm:text-3xl font-bold tracking-tight">心流</span>
                </div>
              ) : (
                <p className="font-mono-num text-4xl sm:text-5xl font-bold tracking-tight text-white">
                  {`${String(animatedMins).padStart(2, "0")}:00`}
                </p>
              )}
              <p className="mt-1 text-xs font-medium text-zinc-400">
                {selectedSubject ? `【${selectedSubject.name}】按 Enter 启程` : "请在右侧选择科目"}
              </p>
              <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.05] px-2.5 py-0.5 font-mono-num text-[10px] text-zinc-300">
                <Clock className="size-2.5 text-teal-300" />
                <span>{expectedStr}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handlePlus}
            disabled={durationMinutes >= 180}
            title="增加 5 分钟 (→ / +)"
            aria-label="增加 5 分钟"
            className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-400 transition-all hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <Plus className="size-4" />
          </button>
        </div>

        {/* Duration Presets */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
          {FOCUS_DURATION_PRESETS.map((p) => {
            const on = durationMinutes === p.value;
            return (
              <button
                key={p.value}
                type="button"
                onClick={() => onDurationChange(p.value)}
                className={`h-7 rounded-full border px-3 text-xs transition-all cursor-pointer ${
                  on
                    ? "border-teal-400/45 bg-teal-500/15 text-teal-200 font-semibold"
                    : "border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:border-white/15 hover:text-zinc-200"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Shortcut Keycap Hints */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-[10px] text-zinc-500">
          <span>
            <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono-num text-[9px] text-zinc-400">
              1~{Math.max(1, Math.min(subjectsCount, 9))}
            </kbd>{" "}
            选科目
          </span>
          <span>·</span>
          <span>
            <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono-num text-[9px] text-zinc-400">
              ←/→
            </kbd>{" "}
            调时
          </span>
          <span>·</span>
          <span>
            <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono-num text-[9px] text-zinc-400">
              Enter
            </kbd>{" "}
            启程
          </span>
        </div>
      </div>

      {/* Bottom Subject Battle Intel Card */}
      {!selectedSubject ? (
        <div className="flex h-[104px] w-full max-w-lg items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 text-xs text-zinc-500">
          👈 在右侧选择科目，即刻载入该科目的投入战况与专属配置
        </div>
      ) : (
        <div
          className="flex h-[104px] w-full max-w-lg flex-col justify-between rounded-xl border p-3 text-left transition-all"
          style={{
            borderColor: `${accentColor}38`,
            background: `linear-gradient(135deg, ${accentColor}10 0%, rgba(255,255,255,0.02) 100%)`,
          }}
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-1.5 text-xs">
            <span className="flex items-center gap-2 font-semibold text-white truncate">
              <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: accentColor }} />
              【{selectedSubject.name}】战况速览
            </span>
            <span className="font-mono-num text-[11px] text-zinc-400 shrink-0">
              {pendingTasks.length > 0 ? `${pendingTasks.length} 项待攻克` : "暂无待办"}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-black/25 px-2 py-1.5">
              <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-400">
                <TrendingUp className="size-3" style={{ color: accentColor }} /> 本周投入
              </div>
              <div className="mt-0.5 font-mono-num text-xs font-semibold text-zinc-100">
                {formatMinutesBrief(subjInsight?.focusMinutes7d ?? 0)}
              </div>
            </div>
            <div className="rounded-lg bg-black/25 px-2 py-1.5">
              <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-400">
                <History className="size-3" style={{ color: accentColor }} /> 上次学习
              </div>
              <div className="mt-0.5 font-mono-num text-xs font-semibold text-zinc-100 truncate">
                {formatRelativeAgo(recentSessions, selectedSubject.id)}
              </div>
            </div>
            <div className="rounded-lg bg-black/25 px-2 py-1.5">
              <div className="flex items-center justify-center gap-1 text-[10px] text-zinc-400">
                <ListTodo className="size-3" style={{ color: accentColor }} /> 有效转化
              </div>
              <div className="mt-0.5 font-mono-num text-xs font-semibold text-teal-300">
                {subjInsight?.conversionPercent ?? 0}%
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
