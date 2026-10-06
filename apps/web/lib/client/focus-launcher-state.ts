import type { StudySessionStatusDto } from "@/lib/contracts";

export type FocusSnapshotDecision = "redirect-active" | "recover-evidence" | "keep-evidence" | "keep-local" | "keep-offline" | "clear-stale";

export function shouldUseOfflineFocusSnapshot(input: {
  online: boolean;
  snapshotSessionId: string;
  snapshotStatus: StudySessionStatusDto;
  activeSessionId: string | null;
  evidenceFlowOpen?: boolean;
  attemptedRecoveryId?: string;
}): FocusSnapshotDecision {
  if (input.snapshotSessionId.startsWith("local-focus-")) return "keep-local";
  if (input.online) {
    if (input.activeSessionId) return "redirect-active";
    if (input.snapshotStatus === "completed" && input.evidenceFlowOpen) {
      return input.attemptedRecoveryId === input.snapshotSessionId ? "keep-evidence" : "recover-evidence";
    }
    return "clear-stale";
  }
  return input.snapshotStatus === "running" || input.snapshotStatus === "paused" || input.snapshotStatus === "closing"
    ? "keep-offline"
    : "clear-stale";
}
