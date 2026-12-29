import { CheckCircle2, Moon, ScrollText } from "lucide-react";
import { useState } from "react";
import { forgeApi } from "../../bridge/transport";
import { Badge, Button, Card, KpiTile, PageHeader } from "../../components/common/Primitives";
import type { BootstrapPayload, InsightsSummary } from "../../types/domain";

const MOOD_TAGS = ["有斗志", "平静", "很累", "焦虑", "麻木", "自责", "分心", "失控"];

export function PeriodReviewsView({
  data,
  insights,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  insights: InsightsSummary | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [periodKind, setPeriodKind] = useState<"weekly" | "monthly">("weekly");
  const [shortcoming, setShortcoming] = useState("");
  const [nextFocus, setNextFocus] = useState("");
  const [sendDraft, setSendDraft] = useState(true);

  const list = data.periodReviews.filter((r) => r.periodKind === periodKind);

  async function handleConfirmReport(e: React.FormEvent) {
    e.preventDefault();
    if (!shortcoming.trim() || !nextFocus.trim()) return;
    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - (periodKind === "weekly" ? 6 : 29) * 86400_000)
      .toISOString()
      .slice(0, 10);
    await forgeApi.upsertPeriodReview({
      workspaceId: data.workspace.id,
      periodKind,
      periodLabel: periodKind === "weekly" ? `周审判报告 (${start} ~ ${end})` : `月度复盘 (${end.slice(0, 7)})`,
      startDate: start,
      endDate: end,
      biggestShortcoming: shortcoming.trim(),
      singleNextFocus: nextFocus.trim(),
      facts: {
        focus7d: insights?.totalFocusMinutes7d ?? 0,
        effective7d: insights?.totalEffectiveMinutes7d ?? 0,
      },
      status: "confirmed",
      sendToDraft: sendDraft,
    });
    setShortcoming("");
    setNextFocus("");
    await onRefresh();
    onNotify("周期报告已冻结归档，纠偏策略已送入确认中心");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="PERIOD AUDIT · 周期复盘与周审判"
        title="本周期唯一最大短板 + 下周期只压这一件事"
        subtitle="冻结周期真实执行事实，不自动篡改现有排期；纠偏动作经草稿箱确认后落地。"
        actions={
          <div className="flex gap-1 rounded-lg border border-white/10 p-1 text-xs">
            {(["weekly", "monthly"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setPeriodKind(k)}
                className={`rounded-md px-3 py-0.5 cursor-pointer ${
                  periodKind === k ? "bg-teal-400/20 text-teal-200 font-medium" : "text-zinc-400"
                }`}
              >
                {k === "weekly" ? "周审判" : "月复盘"}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiTile label="近 7 天实际投入" value={insights?.totalFocusMinutes7d ?? 0} unit="分" />
        <KpiTile label="近 7 天有效学习" value={insights?.totalEffectiveMinutes7d ?? 0} unit="分" tone="text-teal-300" />
        <KpiTile label="14 天平均理解度" value={(insights?.avgUnderstanding14d ?? 0).toFixed(1)} unit="/5" />
        <KpiTile label="复测通过率" value={insights?.retestPassRate ?? 0} unit="%" tone="text-emerald-300" />
      </div>

      <Card className="border-teal-400/25 space-y-3">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
          <ScrollText className="size-4 text-teal-300" /> 撰写并冻结本周期裁决
        </h3>
        <form onSubmit={handleConfirmReport} className="space-y-3">
          <textarea
            rows={2}
            value={shortcoming}
            onChange={(e) => setShortcoming(e.target.value)}
            placeholder="1. 本周期唯一最大短板（用真实事实定位，不泛泛自责）..."
            className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-white"
          />
          <textarea
            rows={2}
            value={nextFocus}
            onChange={(e) => setNextFocus(e.target.value)}
            placeholder="2. 下周期只压这一件事（具体可执行动作）..."
            className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-white"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={sendDraft} onChange={(e) => setSendDraft(e.target.checked)} />
              同步将「下周期唯一焦点」送入确认中心草稿箱
            </label>
            <Button type="submit" variant="primary" size="sm">
              <CheckCircle2 className="size-3.5" /> 确认并冻结本报告
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-2.5">
        {list.map((r) => (
          <Card key={r.id} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white">{r.periodLabel}</span>
              <Badge tone="emerald">已冻结事实</Badge>
            </div>
            <div className="text-xs text-rose-200">最大短板：{r.biggestShortcoming}</div>
            <div className="text-xs text-teal-200">唯一焦点：{r.singleNextFocus}</div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function EveningReviewView({
  data,
  onRefresh,
  onNotify,
}: {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const rev = data.todayReview;
  const [energy, setEnergy] = useState(rev?.energyScore ?? 4);
  const [highlight, setHighlight] = useState(rev?.highlight ?? "");
  const [deviation, setDeviation] = useState(rev?.deviationNote ?? "");
  const [effectiveAct, setEffectiveAct] = useState(rev?.effectiveAction ?? "");
  const [nextFocus, setNextFocus] = useState(rev?.nextFocus ?? "");
  const [moods, setMoods] = useState<string[]>(rev?.moodTags ?? []);
  const [sendDraft, setSendDraft] = useState(true);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTasks = data.tasks.filter((t) => t.plannedDate === todayStr);
  const doneCount = todayTasks.filter((t) => t.completed).length;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await forgeApi.saveDailyReview({
      workspaceId: data.workspace.id,
      energyScore: energy,
      highlight,
      nextFocus,
      deviationNote: deviation,
      effectiveAction: effectiveAct,
      moodTags: moods,
      createTomorrowDraft: sendDraft,
    });
    await onRefresh();
    onNotify(sendDraft ? "晚间复盘已收口，明日最低行动已入草稿箱" : "晚间复盘已保存");
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="EVENING CLOSURE · 每日晚间复盘"
        title="先看今天真实发生了什么，再留下 3 步判断"
        subtitle="事实与情绪分离记录，睡前固定明日唯一的最低阻力启动动作。"
      />

      {/* Top Half: Read-Only Facts */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiTile label="今日实际投入" value={data.todayFocusMinutes} unit="分" />
        <KpiTile label="今日有效学习" value={data.todayEffectiveMinutes} unit="分" tone="text-teal-300" />
        <KpiTile label="今日任务完成" value={`${doneCount}/${todayTasks.length}`} unit="项" />
        <KpiTile label="剩余到期复习" value={data.dueCardIds.length} unit="张" tone="text-amber-300" />
      </div>

      {/* Bottom Half: 3-Step Judgment */}
      <Card className="border-indigo-400/25 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Moon className="size-4 text-indigo-300" /> 留下今天的判断
          </h3>
          <div className="flex items-center gap-1 text-xs">
            <span className="text-zinc-400 mr-1">精力值：</span>
            {[1, 2, 3, 4, 5].map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setEnergy(lv)}
                className={`size-6 rounded-md font-mono-num text-xs cursor-pointer ${
                  energy >= lv ? "bg-indigo-400/30 text-indigo-100" : "bg-white/5 text-zinc-500"
                }`}
              >
                {lv}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <textarea
              rows={3}
              value={highlight}
              onChange={(e) => setHighlight(e.target.value)}
              placeholder="步骤 1A：今天最扎实的真实推进..."
              className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-white"
            />
            <textarea
              rows={3}
              value={deviation}
              onChange={(e) => setDeviation(e.target.value)}
              placeholder="步骤 1B：客观偏差（哪里卡壳、走神或估算偏乐观）..."
              className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-xs text-white"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs text-zinc-400">步骤 2：今天的情绪与状态标签 + 值得保留的有效动作</div>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_TAGS.map((tag) => {
                const on = moods.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setMoods((prev) => (on ? prev.filter((x) => x !== tag) : [...prev, tag]))}
                    className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
                      on ? "bg-indigo-500/25 text-indigo-100 border border-indigo-400/45" : "border border-white/10 text-zinc-400"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <input
              value={effectiveAct}
              onChange={(e) => setEffectiveAct(e.target.value)}
              placeholder="今天做对且明天要保留的一个动作..."
              className="w-full h-9 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-white"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs text-teal-200">步骤 3：确定明日唯一的最低行动</div>
            <input
              value={nextFocus}
              onChange={(e) => setNextFocus(e.target.value)}
              placeholder="明天醒来零阻力启动的第一件事..."
              className="w-full h-10 rounded-xl border border-teal-400/30 bg-black/40 px-3 text-sm text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={sendDraft} onChange={(e) => setSendDraft(e.target.checked)} />
              自动把明日最低行动送入投入草稿箱
            </label>
            <Button type="submit" variant="primary">
              完成今日复盘收口
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
