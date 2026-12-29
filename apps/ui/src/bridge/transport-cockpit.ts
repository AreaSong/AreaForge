import { invoke } from "@tauri-apps/api/core";
import type {
  CanvasLayoutNode,
  FocusSession,
  KnowledgeCard,
  KnowledgePoint,
  KnowledgeRetest,
  MotivationEntry,
  PeriodReview,
  PlanDraft,
  RoadmapStage,
  StudyResource,
  SyllabusNode,
  SyncApplyReport,
  SyncBatch,
  UniversalDraftResponse,
  Workspace,
} from "../types/domain";
import { apiRequest, isTauriRuntime } from "./transport";

export const cockpitApi = {
  upsertPoint(input: {
    id?: string;
    workspaceId: string;
    subjectId: string;
    syllabusNodeId?: string | null;
    title: string;
    boundaryNote?: string;
    status?: string;
    masteryScore?: number;
  }): Promise<KnowledgePoint> {
    return isTauriRuntime()
      ? invoke("upsert_knowledge_point", { input })
      : apiRequest("/api/points", { method: "POST", body: JSON.stringify(input) });
  },

  deletePoint(pointId: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_knowledge_point", { pointId })
      : apiRequest(`/api/points/${encodeURIComponent(pointId)}`, { method: "DELETE" });
  },

  upsertResource(input: {
    id?: string;
    workspaceId: string;
    subjectId: string;
    syllabusNodeId?: string | null;
    kind?: string;
    title: string;
    contentMarkdown: string;
    externalUrl?: string | null;
    attachments?: string[];
    progressPercent?: number;
  }): Promise<StudyResource> {
    return isTauriRuntime()
      ? invoke("upsert_resource", { input })
      : apiRequest("/api/resources", { method: "POST", body: JSON.stringify(input) });
  },

  deleteResource(resourceId: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_resource", { resourceId })
      : apiRequest(`/api/resources/${encodeURIComponent(resourceId)}`, { method: "DELETE" });
  },

  importLearningTree(subjectId: string, markdownOutline: string): Promise<SyllabusNode[]> {
    const input = { subjectId, markdownOutline };
    return isTauriRuntime()
      ? invoke("import_learning_tree", { input })
      : apiRequest("/api/syllabi/import", { method: "POST", body: JSON.stringify(input) });
  },

  practiceMistake(cardId: string, passed: boolean): Promise<KnowledgeCard> {
    const input = { cardId, passed };
    return isTauriRuntime()
      ? invoke("record_mistake_practice", { input })
      : apiRequest("/api/cards/practice", { method: "POST", body: JSON.stringify(input) });
  },

  upsertRetest(input: {
    id?: string;
    workspaceId: string;
    title: string;
    method: string;
    pointIds: string[];
    nodeIds: string[];
    scheduledDate?: string;
  }): Promise<KnowledgeRetest> {
    return isTauriRuntime()
      ? invoke("upsert_retest", { input })
      : apiRequest("/api/retests", { method: "POST", body: JSON.stringify(input) });
  },

  submitRetest(input: {
    retestId: string;
    status: "passed" | "partial" | "failed";
    score: number;
    reflection?: string;
    createRemedyDraft?: boolean;
  }): Promise<KnowledgeRetest> {
    return isTauriRuntime()
      ? invoke("submit_retest", { input })
      : apiRequest("/api/retests/submit", { method: "POST", body: JSON.stringify(input) });
  },

  deleteRetest(retestId: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_retest", { retestId })
      : apiRequest(`/api/retests/${encodeURIComponent(retestId)}`, { method: "DELETE" });
  },

  upsertStage(input: {
    id?: string;
    workspaceId: string;
    name: string;
    mode: string;
    startDate: string;
    endDate: string;
    targetHours: number;
    milestoneGoal?: string;
    sortOrder?: number;
  }): Promise<RoadmapStage> {
    return isTauriRuntime()
      ? invoke("upsert_stage", { input })
      : apiRequest("/api/stages", { method: "POST", body: JSON.stringify(input) });
  },

  deleteStage(stageId: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_stage", { stageId })
      : apiRequest(`/api/stages/${encodeURIComponent(stageId)}`, { method: "DELETE" });
  },

  upsertPlanDraft(input: {
    id?: string;
    workspaceId: string;
    source?: string;
    category?: string;
    subjectId?: string | null;
    syllabusNodeId?: string | null;
    title: string;
    rationale?: string;
    suggestedDate?: string | null;
    estimatedMinutes?: number;
  }): Promise<PlanDraft> {
    return isTauriRuntime()
      ? invoke("upsert_plan_draft", { input })
      : apiRequest("/api/drafts", { method: "POST", body: JSON.stringify(input) });
  },

  resolvePlanDraft(
    draftId: string,
    action: "confirm" | "dismiss" | "reopen",
    targetDate?: string,
  ): Promise<PlanDraft> {
    const input = { draftId, action, targetDate };
    return isTauriRuntime()
      ? invoke("resolve_plan_draft", { input })
      : apiRequest("/api/drafts/resolve", { method: "POST", body: JSON.stringify(input) });
  },

  upsertPeriodReview(input: {
    id?: string;
    workspaceId: string;
    periodKind: "weekly" | "monthly";
    periodLabel: string;
    startDate: string;
    endDate: string;
    biggestShortcoming: string;
    singleNextFocus: string;
    facts?: Record<string, unknown>;
    status?: string;
    sendToDraft?: boolean;
  }): Promise<PeriodReview> {
    return isTauriRuntime()
      ? invoke("upsert_period_review", { input })
      : apiRequest("/api/reviews/period", { method: "POST", body: JSON.stringify(input) });
  },

  upsertMotivation(input: {
    id?: string;
    workspaceId: string;
    kind: string;
    title: string;
    content: string;
    mediaUrl?: string | null;
    pinned?: boolean;
  }): Promise<MotivationEntry> {
    return isTauriRuntime()
      ? invoke("upsert_motivation", { input })
      : apiRequest("/api/motivations", { method: "POST", body: JSON.stringify(input) });
  },

  deleteMotivation(id: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_motivation", { id })
      : apiRequest(`/api/motivations/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  setRecoveryStage(workspaceId: string, stage: number): Promise<Workspace> {
    return isTauriRuntime()
      ? invoke("set_recovery_stage", { workspaceId, stage })
      : apiRequest("/api/recovery", {
          method: "POST",
          body: JSON.stringify({ workspaceId, stage }),
        });
  },

  logManualFocus(input: {
    workspaceId: string;
    subjectId: string;
    minutes: number;
    effectiveMinutes?: number;
    understanding: number;
    summary?: string;
  }): Promise<FocusSession> {
    return isTauriRuntime()
      ? invoke("log_manual_focus", { input })
      : apiRequest("/api/focus/manual", { method: "POST", body: JSON.stringify(input) });
  },

  saveCanvasLayout(input: {
    entityKey: string;
    workspaceId: string;
    x: number;
    y: number;
    pinned: boolean;
  }): Promise<CanvasLayoutNode> {
    return isTauriRuntime()
      ? invoke("save_canvas_layout", { input })
      : apiRequest("/api/canvas/layout", { method: "POST", body: JSON.stringify(input) });
  },

  exportFullBundle(): Promise<SyncBatch> {
    return isTauriRuntime() ? invoke("export_full_bundle") : apiRequest("/api/bundle/export");
  },

  importFullBundle(batch: SyncBatch): Promise<SyncApplyReport> {
    return isTauriRuntime()
      ? invoke("import_full_bundle", { batch })
      : apiRequest("/api/bundle/import", { method: "POST", body: JSON.stringify(batch) });
  },

  generateUniversalDraft(
    kind: string,
    context: string,
    subjectName?: string,
    serverBaseUrl?: string,
    token?: string,
  ): Promise<UniversalDraftResponse> {
    const body = JSON.stringify({ kind, context, subjectName });
    if (isTauriRuntime() && serverBaseUrl?.trim()) {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token?.trim()) headers.Authorization = `Bearer ${token.trim()}`;
      return fetch(`${serverBaseUrl.trim().replace(/\/$/, "")}/api/ai/draft`, {
        method: "POST",
        headers,
        body,
      }).then((r) => r.json() as Promise<UniversalDraftResponse>);
    }
    return apiRequest("/api/ai/draft", { method: "POST", body });
  },
};
