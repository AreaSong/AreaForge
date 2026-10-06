import { filterCurrentSessionEvidence, parseSessionEvidenceReceipt } from "./session-evidence-contract";
import { prisma, type Prisma } from "@areaforge/db";
import type { DailyReviewFactsDto } from "@/lib/contracts/daily-review";
import { getStudyDayRange } from "./date";
import { isStudyActivity } from "./activity-metrics";
import { resolveSelectedMemberWorkspace } from "./exam-workspace-service";
import type { StudySessionEvidenceReceiptDto, StudySessionEvidenceTypeDto } from "@/lib/contracts";

export type { DailyReviewFactsDto } from "@/lib/contracts/daily-review";

export async function getDailyReviewFacts(actorId: string, targetDate = new Date()): Promise<DailyReviewFactsDto> {
  const workspace = await resolveSelectedMemberWorkspace(actorId);
  const day = getStudyDayRange(targetDate);
  const [sessions, tasks, reviewEvents] = await Promise.all([
    prisma.studySession.findMany({
      where: {
        userId: actorId,
        // 科目归档只停止新学习，不能抹去当天已经发生的学习事实。
        subject: { workspaceId: workspace.id },
        status: "COMPLETED",
        startedAt: { gte: day.start, lt: day.end },
      },
      select: {
        id: true,
        subjectId: true,
        effectiveMinutes: true,
        isEffective: true,
        isLowConversion: true,
        activityKind: true,
        activityMode: true,
        subject: { select: { name: true, color: true } },
      },
      orderBy: { startedAt: "asc" },
    }),
    prisma.studyTask.findMany({
      where: {
        ownerUserId: actorId,
        subject: { workspaceId: workspace.id },
        plannedDate: { gte: day.start, lt: day.end },
      },
      select: { status: true },
    }),
    prisma.reviewEvent.findMany({
      where: {
        learningDate: day.start,
        correctedEventId: null,
        reviewSchedule: { workspaceId: workspace.id, ownerUserId: actorId },
      },
      select: { id: true },
    }),
  ]);

  const evidence = sessions.length > 0
    ? await listCurrentStudySessionEvidenceReceipts(actorId, workspace.id, sessions.map((session) => session.id))
    : [];
  const studySessions = sessions.filter(isStudyActivity);
  const subjectFacts = new Map<string, DailyReviewFactsDto["subjects"][number]>();
  for (const session of studySessions) {
    const current = subjectFacts.get(session.subjectId) ?? {
      id: session.subjectId,
      name: session.subject.name,
      color: session.subject.color,
      effectiveMinutes: 0,
      sessionCount: 0,
    };
    current.effectiveMinutes += session.isEffective ? session.effectiveMinutes : 0;
    current.sessionCount += 1;
    subjectFacts.set(session.subjectId, current);
  }

  return {
    studyDayKey: day.key,
    totalMinutes: studySessions.reduce((sum, session) => sum + session.effectiveMinutes, 0),
    effectiveMinutes: studySessions.filter((session) => session.isEffective).reduce((sum, session) => sum + session.effectiveMinutes, 0),
    effectiveSessionCount: studySessions.filter((session) => session.isEffective).length,
    lowConversionCount: studySessions.filter((session) => session.isLowConversion).length,
    plannedTaskCount: tasks.length,
    completedTaskCount: tasks.filter((task) => task.status === "DONE").length,
    confirmedReviewCount: reviewEvents.length,
    evidenceCounts: countEvidence(evidence),
    evidence,
    subjects: Array.from(subjectFacts.values()).sort((left, right) => right.effectiveMinutes - left.effectiveMinutes),
  };
}

// 调用方只传入已按本人、当前工作区和学习日筛选的 session ID。
export async function listCurrentStudySessionEvidenceReceipts(
  actorId: string,
  workspaceId: string,
  sessionIds: string[],
  client: Pick<Prisma.TransactionClient, "auditEvent" | "note" | "mistake" | "masteryRetest"> = prisma,
): Promise<StudySessionEvidenceReceiptDto[]> {
  if (sessionIds.length === 0) return [];
  const events = await client.auditEvent.findMany({
    where: {
      actorId,
      action: "STUDY_SESSION_EVIDENCE_LINKED",
      entityType: "StudySession",
      entityId: { in: sessionIds },
    },
    orderBy: { createdAt: "asc" },
    select: { metadata: true },
  });
  return filterCurrentSessionEvidence(client, actorId, workspaceId, events.flatMap((event) => {
    const receipt = parseSessionEvidenceReceipt(event.metadata);
    return receipt ? [receipt] : [];
  }));
}

function countEvidence(
  evidence: StudySessionEvidenceReceiptDto[],
): Record<StudySessionEvidenceTypeDto, number> {
  return evidence.reduce<Record<StudySessionEvidenceTypeDto, number>>(
    (counts, receipt) => ({ ...counts, [receipt.evidenceType]: counts[receipt.evidenceType] + 1 }),
    { note: 0, mistake: 0, retest: 0 },
  );
}
