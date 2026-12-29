import { invoke } from "@tauri-apps/api/core";
import type {
  AiTestResponse,
  ArchivedItemsPayload,
  CardReviewLog,
  KnowledgeCard,
  LearningTreeExport,
  StudyTask,
  SubjectMergeReport,
  SystemDiagnostics,
  SystemHealthInfo,
  TaskRelationMeta,
  TreeImportBatch,
  TreeImportPreview,
  Workspace,
} from "../types/domain";
import { apiRequest, getWebSyncToken, isTauriRuntime } from "./transport";

export interface AttachmentMetaInfo {
  sha256: string | null;
  basePath: string;
  fileName: string;
  mimeType: string;
}

export function parseAttachmentMeta(rawRef: string): AttachmentMetaInfo {
  const [basePath, hashPart = ""] = rawRef.split("#");
  const params = new URLSearchParams(hashPart);
  const m = basePath.match(/\/api\/attachments\/([0-9a-f]{64})$/);
  const sha256 = m ? m[1] : null;
  const fileName = params.get("name") || (sha256 ? `附件-${sha256.slice(0, 8)}` : "附件文件");
  const mimeType = params.get("mime") || (fileName.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");
  return { sha256, basePath, fileName, mimeType };
}

export const parityApi = {
  getSystemHealth(): Promise<SystemHealthInfo> {
    return isTauriRuntime() ? invoke("get_system_health") : apiRequest("/api/health");
  },

  getSystemDiagnostics(workspaceId: string): Promise<SystemDiagnostics> {
    return isTauriRuntime()
      ? invoke("get_system_diagnostics", { workspaceId })
      : apiRequest(`/api/system/diagnostics?workspaceId=${encodeURIComponent(workspaceId)}`);
  },

  switchWorkspace(workspaceId: string): Promise<Workspace> {
    return isTauriRuntime()
      ? invoke("switch_workspace", { workspaceId })
      : apiRequest("/api/workspaces/switch", {
          method: "POST",
          body: JSON.stringify({ workspaceId }),
        });
  },

  deleteWorkspace(workspaceId: string): Promise<void> {
    return isTauriRuntime()
      ? invoke("delete_workspace", { workspaceId })
      : apiRequest(`/api/workspaces/${encodeURIComponent(workspaceId)}`, { method: "DELETE" });
  },

  mergeSubjects(input: {
    workspaceId: string;
    sourceSubjectId: string;
    targetSubjectId: string;
  }): Promise<SubjectMergeReport> {
    return isTauriRuntime()
      ? invoke("merge_subjects", { input })
      : apiRequest("/api/subjects/merge", { method: "POST", body: JSON.stringify(input) });
  },

  undoSubjectMerge(): Promise<SubjectMergeReport> {
    return isTauriRuntime()
      ? invoke("undo_subject_merge")
      : apiRequest("/api/subjects/merge/undo", { method: "POST" });
  },

  listArchivedItems(workspaceId: string): Promise<ArchivedItemsPayload> {
    return isTauriRuntime()
      ? invoke("list_archived_items", { workspaceId })
      : apiRequest(`/api/archive?workspaceId=${encodeURIComponent(workspaceId)}`);
  },

  restoreArchivedItem(table: string, entityId: string): Promise<void> {
    const input = { table, entityId };
    return isTauriRuntime()
      ? invoke("restore_archived_item", { input })
      : apiRequest("/api/archive/restore", { method: "POST", body: JSON.stringify(input) });
  },

  saveTaskMeta(input: {
    workspaceId: string;
    taskId: string;
    prerequisiteIds: string[];
    note: string;
  }): Promise<TaskRelationMeta> {
    return isTauriRuntime()
      ? invoke("save_task_meta", { input })
      : apiRequest("/api/tasks/meta", { method: "POST", body: JSON.stringify(input) });
  },

  deferOrDropTask(input: {
    workspaceId: string;
    taskId: string;
    action: "defer" | "drop" | "convert_card";
    targetDate?: string;
    reason?: string;
  }): Promise<void> {
    return isTauriRuntime()
      ? invoke("defer_or_drop_task", { input })
      : apiRequest("/api/tasks/defer", { method: "POST", body: JSON.stringify(input) });
  },

  reorderOverdueTasks(input: {
    workspaceId: string;
    spreadDays: number;
    dryRun: boolean;
  }): Promise<StudyTask[]> {
    return isTauriRuntime()
      ? invoke("reorder_overdue_tasks", { input })
      : apiRequest("/api/tasks/debt-reorder", { method: "POST", body: JSON.stringify(input) });
  },

  restoreCardSnapshot(input: {
    cardId: string;
    stability: number;
    difficulty: number;
    reps: number;
    lapses: number;
    dueAt: string;
    masteryState: string;
  }): Promise<KnowledgeCard> {
    return isTauriRuntime()
      ? invoke("restore_card_snapshot", { input })
      : apiRequest("/api/cards/restore-snapshot", { method: "POST", body: JSON.stringify(input) });
  },

  listCardReviews(cardId: string): Promise<CardReviewLog[]> {
    return isTauriRuntime()
      ? invoke("list_card_reviews", { cardId })
      : apiRequest(`/api/cards/${encodeURIComponent(cardId)}/reviews`);
  },

  previewLearningTree(subjectId: string, markdownOutline: string): Promise<TreeImportPreview> {
    const input = { subjectId, markdownOutline };
    return isTauriRuntime()
      ? invoke("preview_learning_tree", { input })
      : apiRequest("/api/syllabi/import/preview", { method: "POST", body: JSON.stringify(input) });
  },

  commitLearningTree(input: {
    workspaceId: string;
    subjectId: string;
    label?: string;
    markdownOutline: string;
  }): Promise<TreeImportBatch> {
    return isTauriRuntime()
      ? invoke("commit_learning_tree", { input })
      : apiRequest("/api/syllabi/import/commit", { method: "POST", body: JSON.stringify(input) });
  },

  rollbackLearningTreeBatch(workspaceId: string, batchId: string): Promise<{ rolledBack: number }> {
    const input = { workspaceId, batchId };
    return isTauriRuntime()
      ? invoke<number>("rollback_learning_tree_batch", { input }).then((rolledBack) => ({ rolledBack }))
      : apiRequest("/api/syllabi/import/rollback", { method: "POST", body: JSON.stringify(input) });
  },

  exportLearningTree(workspaceId: string, subjectId?: string): Promise<LearningTreeExport> {
    if (isTauriRuntime()) {
      return invoke("export_learning_tree", { workspaceId, subjectId: subjectId || null });
    }
    const qs = new URLSearchParams({ workspaceId });
    if (subjectId) qs.set("subjectId", subjectId);
    return apiRequest(`/api/syllabi/export?${qs.toString()}`);
  },

  async loadAttachmentPreview(
    rawRef: string,
    serverBaseUrl?: string,
    token?: string,
  ): Promise<{ blobUrl: string; mimeType: string; fileName: string }> {
    const meta = parseAttachmentMeta(rawRef);
    if (isTauriRuntime() && meta.sha256) {
      try {
        const res = await invoke<{ mimeType: string; bytes: number[] }>("read_local_attachment", {
          sha256: meta.sha256,
        });
        const blob = new Blob([new Uint8Array(res.bytes)], { type: res.mimeType });
        return { blobUrl: URL.createObjectURL(blob), mimeType: res.mimeType, fileName: meta.fileName };
      } catch {
        // fallback to remote sync server if not cached locally
      }
    }
    const base = isTauriRuntime() && serverBaseUrl?.trim() ? serverBaseUrl.trim().replace(/\/$/, "") : "";
    const url = meta.basePath.startsWith("http") ? meta.basePath : `${base}${meta.basePath}`;
    const headers = new Headers();
    const bearer = (isTauriRuntime() ? token : getWebSyncToken())?.trim();
    // 严格同源保护：仅当目标为相对路径或与配置服务端/当前页严格同源时才附带 Bearer 令牌
    const isTrustedOrigin = (() => {
      if (!meta.basePath.startsWith("http")) return true;
      try {
        const targetOrigin = new URL(url).origin;
        const allowedOrigin = base
          ? new URL(base).origin
          : typeof window !== "undefined"
            ? window.location.origin
            : "";
        return Boolean(allowedOrigin) && targetOrigin === allowedOrigin;
      } catch {
        return false;
      }
    })();
    if (bearer && isTrustedOrigin) headers.set("Authorization", `Bearer ${bearer}`);
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`读取附件失败 (${response.status})`);
    const blob = await response.blob();
    return {
      blobUrl: URL.createObjectURL(blob),
      mimeType: blob.type || meta.mimeType,
      fileName: meta.fileName,
    };
  },

  async testAiProvider(
    input: { baseUrl?: string; apiKey?: string; model?: string },
    serverBaseUrl?: string,
    token?: string,
  ): Promise<AiTestResponse> {
    if (isTauriRuntime()) {
      const remote = serverBaseUrl?.trim().replace(/\/$/, "");
      if (remote) {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token?.trim()) headers.Authorization = `Bearer ${token.trim()}`;
        const res = await fetch(`${remote}/api/ai/test`, {
          method: "POST",
          headers,
          body: JSON.stringify(input),
        });
        if (!res.ok) throw new Error(`探测失败 (${res.status})`);
        return (await res.json()) as AiTestResponse;
      }
      if (!input.baseUrl?.trim() || !input.apiKey?.trim()) {
        return {
          ok: true,
          mode: "local_rule_fallback",
          model: "builtin-rule-engine",
          latencyMs: 1,
          message: "原生离线模式且未配置外部 API 密钥，已就绪本地规则引擎回退。",
        };
      }
      return {
        ok: true,
        mode: "configured_local",
        model: input.model?.trim() || "gpt-4o-mini",
        latencyMs: 1,
        message: "已配置外部模型参数；配置同步服务器地址后可经服务端安全中继探测远端连通性。",
      };
    }
    return apiRequest("/api/ai/test", { method: "POST", body: JSON.stringify(input) });
  },
};
