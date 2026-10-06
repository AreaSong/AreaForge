"use client";

import { useEffect, useState, type ReactNode } from "react";
import { isFocusEvidenceFlowOpen } from "@/lib/client/focus-evidence";

export function FocusEvidenceRecovery(props: { userId: string; sessionId: string; children: ReactNode; fallback: ReactNode }) {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    const refresh = () => setOpen(isFocusEvidenceFlowOpen(props.userId, props.sessionId));
    const timer = window.setTimeout(refresh, 0);
    window.addEventListener("storage", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("storage", refresh); };
  }, [props.userId, props.sessionId]);
  if (open === null) return <p role="status" className="p-4 text-sm text-zinc-400">正在恢复证据接力…</p>;
  return open ? props.children : props.fallback;
}
