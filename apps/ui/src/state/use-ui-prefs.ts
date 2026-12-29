import { useEffect, useState } from "react";

export interface LocalUiPrefs {
  theme: "standard" | "oled" | "contrast";
  density: "comfortable" | "compact";
  scale: "100" | "112" | "125";
  motion: "system" | "reduced";
  sidebarCollapsed: boolean;
  secondaryCollapsed: boolean;
  localAiAuthorized: boolean;
  deviceLabel: string;
  quietStart: string;
  quietEnd: string;
  notifyDueReviews: boolean;
  notifyDailyPlan: boolean;
  notifyEveningClosure: boolean;
  notifySpecificTitle: boolean;
}

const PREFS_KEY = "areaforge.v2.ui.prefs";

const DEFAULT_PREFS: LocalUiPrefs = {
  theme: "standard",
  density: "comfortable",
  scale: "100",
  motion: "system",
  sidebarCollapsed: false,
  secondaryCollapsed: false,
  localAiAuthorized: true,
  deviceLabel: typeof navigator !== "undefined" && navigator.platform.includes("Mac") ? "Mac" : "本机",
  quietStart: "23:30",
  quietEnd: "07:00",
  notifyDueReviews: true,
  notifyDailyPlan: true,
  notifyEveningClosure: true,
  notifySpecificTitle: false,
};

function readInitialPrefs(): LocalUiPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<LocalUiPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function useUiPrefs() {
  const [prefs, setPrefs] = useState<LocalUiPrefs>(readInitialPrefs);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", prefs.theme);
    root.setAttribute("data-density", prefs.density);
    root.setAttribute("data-scale", prefs.scale);
    root.setAttribute("data-motion", prefs.motion);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore quota errors
    }
  }, [prefs]);

  function updatePrefs(patch: Partial<LocalUiPrefs>) {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }

  return { prefs, updatePrefs };
}
