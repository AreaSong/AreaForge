import type { LocalUiPrefs } from "../state/use-ui-prefs";
import type { BootstrapPayload } from "../types/domain";

export type ReminderCategory = "review" | "plan" | "evening";

function parseMinutes(hhmm: string): number | null {
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function isWithinQuietHours(nowHHMM: string, quietStart: string, quietEnd: string): boolean {
  const now = parseMinutes(nowHHMM);
  const start = parseMinutes(quietStart);
  const end = parseMinutes(quietEnd);
  if (now === null || start === null || end === null || start === end) return false;
  if (start < end) return now >= start && now < end;
  // 跨午夜安静时段（例如 23:30 ~ 07:00）
  return now >= start || now < end;
}

function buildPayload(category: ReminderCategory, data: BootstrapPayload, specificTitle: boolean) {
  const today = new Date().toISOString().slice(0, 10);
  const openToday = data.tasks.filter((t) => !t.completed && t.plannedDate === today).length;
  if (category === "review") {
    return {
      title: specificTitle ? `到期复习提醒（${data.dueCardIds.length} 张待刷）` : "AreaForge 学习提醒",
      body: `当前有 ${data.dueCardIds.length} 张到期 FSRS 闪卡/错题，趁遗忘临界点前快速巩固。`,
      route: "/knowledge/reviews",
    };
  }
  if (category === "evening") {
    return {
      title: specificTitle ? "晚间复盘待收口" : "AreaForge 学习提醒",
      body: "睡前 3 分钟完成今日事实复盘，固定明日零阻力启动的第一件事。",
      route: "/roadmap/reviews/daily",
    };
  }
  return {
    title: specificTitle ? `今日行动提醒（剩余 ${openToday} 项）` : "AreaForge 学习提醒",
    body: `今日首要推荐：${data.nextAction.title}`,
    route: "/today",
  };
}

export function sendTestReminder(
  category: ReminderCategory,
  data: BootstrapPayload,
  prefs: LocalUiPrefs,
  onNotify: (msg: string) => void,
  onNavigate?: (path: string) => void,
): void {
  const payload = buildPayload(category, data, prefs.notifySpecificTitle);
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    const n = new Notification(payload.title, { body: payload.body, tag: `af-test-${category}` });
    n.onclick = () => {
      window.focus();
      onNavigate?.(payload.route);
      n.close();
    };
    onNotify(`已通过系统通知发送「${payload.title}」`);
    return;
  }
  onNotify(`前台测试提醒：${payload.title} — ${payload.body}`);
}

export function maybeSendForegroundReminder(
  data: BootstrapPayload,
  prefs: LocalUiPrefs,
  onNavigate: (path: string) => void,
): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (document.visibilityState !== "visible" || data.activeFocus) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (isWithinQuietHours(hhmm, prefs.quietStart, prefs.quietEnd)) return;

  const today = now.toISOString().slice(0, 10);
  const candidates: ReminderCategory[] = [];
  if (prefs.notifyDueReviews && data.dueCardIds.length > 0) candidates.push("review");
  if (prefs.notifyDailyPlan && data.tasks.some((t) => !t.completed && t.plannedDate === today)) {
    candidates.push("plan");
  }
  if (prefs.notifyEveningClosure && now.getHours() >= 20 && !data.todayReview) {
    candidates.push("evening");
  }

  for (const cat of candidates) {
    const dedupeKey = `areaforge.v2.notified.${data.workspace.id}.${today}.${cat}`;
    if (window.localStorage.getItem(dedupeKey) === "1") continue;
    const payload = buildPayload(cat, data, prefs.notifySpecificTitle);
    const n = new Notification(payload.title, { body: payload.body, tag: `af-${cat}-${today}` });
    n.onclick = () => {
      window.focus();
      onNavigate(payload.route);
      n.close();
    };
    window.localStorage.setItem(dedupeKey, "1");
    break;
  }
}
