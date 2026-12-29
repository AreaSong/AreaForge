import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  LockKeyhole,
  Route,
  ShieldAlert,
  Sparkles,
  Timer,
} from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { setWebSyncToken } from "../../bridge/transport";
import { Badge, Button, Card } from "../../components/common/Primitives";

const LOOP_STEPS = [
  {
    index: "01",
    title: "目标与考纲定界",
    metric: "树状拆解 · 权重配额",
    desc: "把整本考试大纲拆成可量化节点，区分核心高频与暂缓边界，告别无边界焦虑。",
    icon: BookOpen,
  },
  {
    index: "02",
    title: "今日最小阻力行动",
    metric: "三问状态 · 欠账显式处理",
    desc: "每天只锁定主线与保底最小任务，逾期欠账支持拆小 25m 或智能重排，不默默堆积。",
    icon: CalendarCheck2,
  },
  {
    index: "03",
    title: "沉浸计时与有效转化",
    metric: "灵动岛 · 真实有效时长",
    desc: "独立记录总时长与扣除走神后的真实有效学习时长，收口直接沉淀闪卡与错题。",
    icon: Timer,
  },
  {
    index: "04",
    title: "错题证据与 FSRS 记忆",
    metric: "遗忘曲线 · 不污染排期练习",
    desc: "统一间隔复习流支持 1~4 快捷键与评分纠错，错题专项练习独立统计不篡改排期。",
    icon: Sparkles,
  },
  {
    index: "05",
    title: "专项复测与全真模考",
    metric: "3 步失分归因 · 补救入草稿",
    desc: "把每次复测分数与模考失分精确回写到考纲节点掌握度，拒绝「感觉会了」。",
    icon: FileCheck2,
  },
  {
    index: "06",
    title: "周期审判与路线纠偏",
    metric: "冻结事实 · 单点纠偏",
    desc: "基于近 7/14 天各科预算与转化率自动识别最大短板，下周期只压一件事。",
    icon: Route,
  },
] as const;

interface LoginUnlockScreenProps {
  initialError: string | null;
  onUnlock: () => Promise<void>;
}

export function LoginUnlockScreen({ initialError, onUnlock }: LoginUnlockScreenProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(initialError);

  const step = LOOP_STEPS[activeStep];
  const StepIcon = step.icon;

  function handleKeyEvent(e: KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token.trim()) {
      setLocalError("请输入自托管服务端配置的访问令牌 (FORGE_SYNC_TOKEN)。");
      return;
    }
    setPending(true);
    setLocalError(null);
    setWebSyncToken(token.trim());
    try {
      await onUnlock();
    } catch (err) {
      setWebSyncToken("");
      setLocalError(err instanceof Error ? err.message : "令牌验证未通过，请核对后重试。");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--af-canvas)] text-zinc-100 flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Left: 6-Step Learning Loop Interactive Showcase */}
        <Card className="lg:col-span-7 flex flex-col justify-between gap-6 p-6 border-teal-400/20 bg-gradient-to-br from-[#0d171c] via-[#0b1015] to-[#090d11]">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-teal-300">
              <img src="/brand/areaforge-logo-symbol.svg" alt="AreaForge" className="size-7" />
              <span className="text-base font-bold tracking-tight">AreaForge V2</span>
              <Badge tone="teal">Local-First 多端督战驾驶舱</Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              把长期备考做成可验证的六步工程闭环
            </h1>
            <p className="text-xs leading-relaxed text-zinc-400">
              Rust SQLite WAL 本地优先底座 · HLC/LWW 双向增量同步 · macOS / Windows / iOS / iPadOS / Android / Web PWA 全端一致体验。
            </p>
          </div>

          <div className="rounded-2xl border border-teal-400/25 bg-black/35 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-semibold text-white">
                <StepIcon className="size-4 text-teal-300" />
                <span className="font-mono-num text-teal-300">{step.index}</span>
                {step.title}
              </span>
              <Badge tone="sky">{step.metric}</Badge>
            </div>
            <p className="text-xs leading-relaxed text-zinc-300">{step.desc}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {LOOP_STEPS.map((item, idx) => (
              <button
                key={item.index}
                type="button"
                onClick={() => setActiveStep(idx)}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                  idx === activeStep
                    ? "border-teal-400/50 bg-teal-400/15 text-white"
                    : "border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                }`}
              >
                <div className="font-mono-num text-[10px] text-teal-300">{item.index}</div>
                <div className="truncate font-medium mt-0.5">{item.title}</div>
              </button>
            ))}
          </div>
        </Card>

        {/* Right: Fail-Closed Bearer Token Unlock Panel */}
        <Card className="lg:col-span-5 flex flex-col justify-center gap-5 p-6 border-white/12">
          <div className="space-y-1.5">
            <div className="inline-flex size-10 items-center justify-center rounded-xl border border-teal-400/30 bg-teal-400/10 text-teal-300">
              <LockKeyhole className="size-5" />
            </div>
            <h2 className="text-lg font-bold text-white">解锁私有备考驾驶舱</h2>
            <p className="text-xs text-zinc-400">
              当前 Web 实例启用了 Fail-Closed Bearer 鉴权。请输入服务端配置的访问令牌进入，令牌仅保存在当前浏览器本地。
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <label className="block space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <KeyRound className="size-3.5 text-teal-300" /> 访问令牌（FORGE_SYNC_TOKEN）
              </span>
              <div className="relative">
                <input
                  type={showToken ? "text" : "password"}
                  autoFocus
                  autoComplete="current-password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  onKeyUp={handleKeyEvent}
                  onKeyDown={handleKeyEvent}
                  placeholder="粘贴您的 Bearer Token..."
                  className="h-10 w-full rounded-xl border border-white/12 bg-black/45 pl-3 pr-10 text-sm text-white placeholder:text-zinc-600 focus:border-teal-400/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  aria-label={showToken ? "隐藏令牌" : "显示令牌"}
                  className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-white cursor-pointer"
                >
                  {showToken ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </label>

            {capsLockOn ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
                <ShieldAlert className="size-3.5 shrink-0" /> 检测到 CapsLock 大写锁定已开启
              </div>
            ) : null}

            {localError ? (
              <div className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {localError}
              </div>
            ) : null}

            <Button type="submit" variant="primary" size="md" disabled={pending} className="w-full h-10">
              {pending ? "正在校验令牌..." : "验证并进入驾驶舱"}
              <ArrowRight className="size-4" />
            </Button>
          </form>

          <div className="border-t border-white/[0.08] pt-3 text-[11px] text-zinc-500 leading-relaxed">
            提示：原生桌面端与移动端直接读取本地 SQLite，无需登录即可离线学习；公共浏览器使用完毕后可在左下角点击「锁定退出」。
          </div>
        </Card>
      </div>
    </div>
  );
}
