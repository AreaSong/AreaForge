import { invoke } from "@tauri-apps/api/core";
import type {
  AiCardDraftResponse,
  AiCoachResponse,
  AppSettings,
  BootstrapPayload,
  DailyReview,
  ExamLossItem,
  ExamRecord,
  ExamSubjectScore,
  FocusSession,
  InsightsSummary,
  KnowledgeCard,
  ReviewRating,
  StudyTask,
  Subject,
  SyllabusNode,
  SyncApplyReport,
  SyncBatch,
  UploadResponse,
  Workspace,
} from "../types/domain";
import { cockpitApi } from "./transport-cockpit";
import { parityApi } from "./transport-parity";

const WEB_TOKEN_STORAGE_KEY = "areaforge.v2.web.syncToken";

export class ApiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiHttpError";
    this.status = status;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function getWebSyncToken(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(WEB_TOKEN_STORAGE_KEY) ?? "";
}

export function setWebSyncToken(token: string): void {
  if (typeof window === "undefined") return;
  if (token.trim()) {
    window.localStorage.setItem(WEB_TOKEN_STORAGE_KEY, token.trim());
  } else {
    window.localStorage.removeItem(WEB_TOKEN_STORAGE_KEY);
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!(init?.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const token = getWebSyncToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(path, { ...init, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof body?.error === "string" ? body.error : `请求失败 (${response.status})`;
    throw new ApiHttpError(message, response.status);
  }
  return body as T;
}

export const forgeApi = {
  ...cockpitApi,
  ...parityApi,

  bootstrap(): Promise<BootstrapPayload> {
    return isTauriRuntime() ? invoke("bootstrap") : apiRequest("/api/bootstrap");
  },

  getInsights(workspaceId: string): Promise<InsightsSummary> {
    return isTauriRuntime()
      ? invoke("get_insights", { workspaceId })
      : apiRequest(`/api/insights?workspaceId=${encodeURIComponent(workspaceId)}`);
  },

  upsertWorkspace(input: {
    id?: string;
    name: string;
    targetExamDate: string | null;
    dailyGoalMinutes: number;
  }): Promise<Workspace> {
    return isTauriRuntime()
      ? invoke("upsert_workspace", { input })
      : apiRequest("/api/workspaces", { method: "POST", body: JSON.stringify(input) });
  },

  upsertSubject(input: {
    id?: string;
    workspaceId: string;
    name: string;
    color: string;
    groupName?: string | null;
    weeklyBudgetMinutes?: number;
    targetWeight: number;
    sortOrder?: number;
  }): Promise<Subject> {
    return isTauriRuntime()
      ? invoke("upsert_subject", { input })
      : apiRequest("/api/subjects", { method: "POST", body: JSON.stringify(input) });
  },

  deleteSubject(subjectId: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_subject", { subjectId })
      : apiRequest(`/api/subjects/${encodeURIComponent(subjectId)}`, { method: "DELETE" });
  },

  upsertSyllabus(input: {
    id?: string;
    subjectId: string;
    parentId?: string | null;
    title: string;
    status?: string;
    importance: number;
    masteryScore: number;
  }): Promise<SyllabusNode> {
    return isTauriRuntime()
      ? invoke("upsert_syllabus", { input })
      : apiRequest("/api/syllabus", { method: "POST", body: JSON.stringify(input) });
  },

  upsertTask(input: {
    id?: string;
    workspaceId: string;
    subjectId: string;
    syllabusNodeId?: string | null;
    title: string;
    plannedDate?: string;
    priority?: number;
    estimatedMinutes?: number;
  }): Promise<StudyTask> {
    return isTauriRuntime()
      ? invoke("upsert_task", { input })
      : apiRequest("/api/tasks", { method: "POST", body: JSON.stringify(input) });
  },

  toggleTask(taskId: string, completed: boolean): Promise<StudyTask> {
    return isTauriRuntime()
      ? invoke("toggle_task", { taskId, completed })
      : apiRequest("/api/tasks/toggle", {
          method: "POST",
          body: JSON.stringify({ taskId, completed }),
        });
  },

  deleteTask(taskId: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_task", { taskId })
      : apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, { method: "DELETE" });
  },

  startFocus(input: {
    workspaceId: string;
    subjectId: string;
    taskId?: string | null;
    mode?: string;
    goalMinutes: number;
  }): Promise<FocusSession> {
    return isTauriRuntime()
      ? invoke("start_focus", { input })
      : apiRequest("/api/focus/start", { method: "POST", body: JSON.stringify(input) });
  },

  pauseFocus(sessionId: string): Promise<FocusSession> {
    return isTauriRuntime()
      ? invoke("pause_focus", { sessionId })
      : apiRequest("/api/focus/pause", { method: "POST", body: JSON.stringify({ sessionId }) });
  },

  resumeFocus(sessionId: string): Promise<FocusSession> {
    return isTauriRuntime()
      ? invoke("resume_focus", { sessionId })
      : apiRequest("/api/focus/resume", { method: "POST", body: JSON.stringify({ sessionId }) });
  },

  completeFocus(input: {
    sessionId: string;
    understanding: number;
    effectiveMinutes?: number;
    summary?: string;
    markTaskDone?: boolean;
    quickCard?: {
      kind: "flashcard" | "mistake";
      front: string;
      back: string;
      syllabusNodeId?: string | null;
    };
  }): Promise<FocusSession> {
    return isTauriRuntime()
      ? invoke("complete_focus", { input })
      : apiRequest("/api/focus/complete", { method: "POST", body: JSON.stringify(input) });
  },

  cancelFocus(sessionId: string): Promise<FocusSession> {
    return isTauriRuntime()
      ? invoke("cancel_focus", { sessionId })
      : apiRequest("/api/focus/cancel", { method: "POST", body: JSON.stringify({ sessionId }) });
  },

  saveDailyReview(input: {
    workspaceId: string;
    reviewDate?: string;
    energyScore: number;
    highlight: string;
    nextFocus: string;
    deviationNote?: string;
    effectiveAction?: string;
    moodTags?: string[];
    createTomorrowDraft?: boolean;
  }): Promise<DailyReview> {
    return isTauriRuntime()
      ? invoke("save_daily_review", { input })
      : apiRequest("/api/reviews/daily", { method: "POST", body: JSON.stringify(input) });
  },

  upsertCard(input: {
    id?: string;
    workspaceId: string;
    subjectId: string;
    syllabusNodeId?: string | null;
    kind: "flashcard" | "mistake";
    front: string;
    back: string;
    errorTag?: string | null;
    masteryState?: string;
    attachments?: string[];
  }): Promise<KnowledgeCard> {
    return isTauriRuntime()
      ? invoke("upsert_card", { input })
      : apiRequest("/api/cards", { method: "POST", body: JSON.stringify(input) });
  },

  deleteCard(cardId: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_card", { cardId })
      : apiRequest(`/api/cards/${encodeURIComponent(cardId)}`, { method: "DELETE" });
  },

  reviewCard(cardId: string, rating: ReviewRating, durationMs?: number): Promise<KnowledgeCard> {
    return isTauriRuntime()
      ? invoke("review_card", { input: { cardId, rating, durationMs } })
      : apiRequest("/api/cards/review", {
          method: "POST",
          body: JSON.stringify({ cardId, rating, durationMs }),
        });
  },

  createExam(input: {
    id?: string;
    workspaceId: string;
    title: string;
    examDate: string;
    totalScore: number;
    fullScore: number;
    targetScore?: number;
    status?: "draft" | "confirmed";
    durationMinutes?: number;
    subjectScores: ExamSubjectScore[];
    weakNodeIds: string[];
    lossItems?: ExamLossItem[];
    notes?: string;
  }): Promise<ExamRecord> {
    return isTauriRuntime()
      ? invoke("create_exam", { input })
      : apiRequest("/api/exams", { method: "POST", body: JSON.stringify(input) });
  },

  updateSettings(input: Partial<AppSettings>): Promise<AppSettings> {
    return isTauriRuntime()
      ? invoke("update_settings", { input })
      : apiRequest("/api/settings", { method: "POST", body: JSON.stringify(input) });
  },

  exportSyncChanges(sinceHlc: string): Promise<SyncBatch> {
    return invoke("export_sync_changes", { sinceHlc });
  },

  applySyncChanges(batch: SyncBatch): Promise<SyncApplyReport> {
    return invoke("apply_sync_changes", { batch });
  },

  toggleMiniWindow(mini: boolean): Promise<void> {
    if (!isTauriRuntime()) return Promise.resolve();
    return invoke("toggle_mini_window", { mini });
  },

  async uploadAttachment(file: File, serverBaseUrl?: string, token?: string): Promise<UploadResponse> {
    let out: UploadResponse;
    if (isTauriRuntime()) {
      const bytes = Array.from(new Uint8Array(await file.arrayBuffer()));
      out = await invoke<UploadResponse>("upload_local_attachment", {
        fileName: file.name,
        bytes,
      });
      if (serverBaseUrl?.trim()) {
        const form = new FormData();
        form.append("file", file);
        const headers = new Headers();
        if (token?.trim()) headers.set("Authorization", `Bearer ${token.trim()}`);
        await fetch(`${serverBaseUrl.trim().replace(/\/$/, "")}/api/attachments`, {
          method: "POST",
          headers,
          body: form,
        }).catch(() => undefined);
      }
    } else {
      const form = new FormData();
      form.append("file", file);
      out = await apiRequest<UploadResponse>("/api/attachments", { method: "POST", body: form });
    }
    const meta = `name=${encodeURIComponent(file.name)}&mime=${encodeURIComponent(out.mimeType)}`;
    return { ...out, url: `${out.url}#${meta}` };
  },

  generateAiCoach(serverBaseUrl?: string, token?: string): Promise<AiCoachResponse> {
    if (isTauriRuntime() && serverBaseUrl?.trim()) {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token?.trim()) headers.Authorization = `Bearer ${token.trim()}`;
      return fetch(`${serverBaseUrl.trim().replace(/\/$/, "")}/api/ai/coach`, {
        method: "POST",
        headers,
      }).then((r) => r.json() as Promise<AiCoachResponse>);
    }
    return apiRequest("/api/ai/coach", { method: "POST" });
  },

  generateAiCardDraft(
    note: string,
    subjectName: string,
    serverBaseUrl?: string,
    token?: string,
  ): Promise<AiCardDraftResponse> {
    const payload = JSON.stringify({ note, subjectName });
    if (isTauriRuntime() && serverBaseUrl?.trim()) {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token?.trim()) headers.Authorization = `Bearer ${token.trim()}`;
      return fetch(`${serverBaseUrl.trim().replace(/\/$/, "")}/api/ai/card-draft`, {
        method: "POST",
        headers,
        body: payload,
      }).then((r) => r.json() as Promise<AiCardDraftResponse>);
    }
    return apiRequest("/api/ai/card-draft", { method: "POST", body: payload });
  },
};
