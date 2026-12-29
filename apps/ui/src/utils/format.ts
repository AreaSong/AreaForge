import type { DeviceTier, FocusSession } from "../types/domain";

export interface LatexSegment {
  kind: "text" | "inline" | "display";
  content: string;
}

export function splitLatexSegments(input: string): LatexSegment[] {
  const segments: LatexSegment[] = [];
  const pattern = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  for (const match of input.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      segments.push({ kind: "text", content: input.slice(lastIndex, start) });
    }
    if (match[1] !== undefined) {
      segments.push({ kind: "display", content: match[1].trim() });
    } else if (match[2] !== undefined) {
      segments.push({ kind: "inline", content: match[2].trim() });
    }
    lastIndex = start + match[0].length;
  }
  if (lastIndex < input.length) {
    segments.push({ kind: "text", content: input.slice(lastIndex) });
  }
  return segments;
}

export function computeElapsedSecs(session: FocusSession | null, nowMs = Date.now()): number {
  if (!session) return 0;
  if (session.status !== "running" || !session.lastResumedAt) {
    return Math.max(0, session.accumulatedSecs);
  }
  const resumedMs = Date.parse(session.lastResumedAt);
  if (Number.isNaN(resumedMs)) return Math.max(0, session.accumulatedSecs);
  const delta = Math.max(0, Math.floor((nowMs - resumedMs) / 1000));
  return session.accumulatedSecs + delta;
}

export function formatStopwatch(totalSecs: number): string {
  const safe = Math.max(0, Math.floor(totalSecs));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatMinutesBrief(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function daysUntilDate(targetDate: string | null, nowMs = Date.now()): number | null {
  if (!targetDate) return null;
  const targetMs = Date.parse(`${targetDate}T00:00:00Z`);
  if (Number.isNaN(targetMs)) return null;
  return Math.ceil((targetMs - nowMs) / 86_400_000);
}

export function resolveDeviceTier(width: number): DeviceTier {
  if (width >= 1024) return "desktop";
  if (width >= 768) return "tablet";
  return "mobile";
}
