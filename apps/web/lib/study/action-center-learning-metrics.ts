import type { SubjectStudyMinutesDto } from "@/lib/contracts/action-center";
import { isStudyActivity, type ActivityMetricSession } from "./activity-metrics";

export function aggregateSubjectStudyMinutes(
  sessions: Array<ActivityMetricSession & { subjectId: string; subject: { name: string } }>,
): SubjectStudyMinutesDto[] {
  const subjects = new Map<string, SubjectStudyMinutesDto>();
  for (const session of sessions) {
    if (!session.isEffective || !isStudyActivity(session) || session.effectiveMinutes <= 0) continue;
    const current = subjects.get(session.subjectId) ?? {
      subjectId: session.subjectId,
      title: session.subject.name,
      effectiveMinutes: 0,
    };
    current.effectiveMinutes += session.effectiveMinutes;
    subjects.set(session.subjectId, current);
  }
  return [...subjects.values()].sort((a, b) => b.effectiveMinutes - a.effectiveMinutes || a.subjectId.localeCompare(b.subjectId));
}
