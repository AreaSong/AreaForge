import { getStudySessionById, listStudySessionEvidenceReceipts } from "./session-query-service";

// 本机快照只定位 ID；恢复正文和回执必须重新通过既有 owner/workspace 查询。
export async function loadFocusEvidenceRecovery(
  actorId: string,
  sessionId: string | undefined,
  queries = { getStudySessionById, listStudySessionEvidenceReceipts },
) {
  if (!sessionId || sessionId.startsWith("local-focus-")) return null;
  const session = await queries.getStudySessionById(sessionId, actorId);
  if (!session || session.status !== "completed" || session.activityMode !== "FREE_STUDY") return null;
  const receipts = await queries.listStudySessionEvidenceReceipts(session.id, actorId);
  return { session, receipts };
}
