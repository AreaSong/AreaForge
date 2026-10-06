import { redirect } from "next/navigation";
import { FocusLauncher } from "@/components/focus-launcher";
import { FocusSessionClient } from "@/components/focus-session-client";
import { FocusEvidenceRecovery } from "@/components/focus-evidence-recovery";
import { loadFocusEvidenceRecovery } from "@/lib/study/focus-evidence-recovery";
import { PageFrame } from "@/components/ui/page";
import { getCurrentUser } from "@/lib/auth/session";
import { getRouteMetadata, sanitizeReturnPath, withReturnTo } from "@/lib/navigation/app-navigation";
import { activitySourcePath } from "@/lib/navigation/activity-route";
import { getActiveStudySession, getStudySessionById, listStudySessionEvidenceReceipts } from "@/lib/study/session-query-service";
import { getFocusLauncherSummary, listStudyTasks, listSubjects } from "@/lib/study/study-query-service";
import { listKnowledgePoints } from "@/lib/study/knowledge-point-service";
import { listSyllabusOptions } from "@/lib/study/syllabus-service";

export const dynamic = "force-dynamic";
export const metadata = getRouteMetadata("/focus");

export default async function FocusLandingPage({ searchParams }: { searchParams: Promise<{ returnTo?: string; mode?: string; command?: string; subjectId?: string; taskId?: string; goalMinutes?: string; source?: string; resumeSessionId?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const query = await searchParams;
  const returnTo = sanitizeReturnPath(query.returnTo ?? "/today");
  const [activeSession, subjects, tasks, syllabusNodes, knowledgePoints, launcherSummary] = await Promise.all([
    getActiveStudySession(user.id),
    listSubjects(user.id),
    listStudyTasks(user.id),
    listSyllabusOptions(user.id),
    listKnowledgePoints(user.id),
    getFocusLauncherSummary(user.id),
  ]);
  const requestedTask = tasks.find(
    (task) => task.id === query.taskId && (task.status === "todo" || task.status === "in_progress"),
  ) ?? null;
  const requestedSubject = subjects.find((subject) => subject.id === query.subjectId) ?? null;
  const initialSubject = requestedTask
    ? subjects.find((subject) => subject.id === requestedTask.subjectId) ?? null
    : requestedSubject;
  const matchingTask = requestedTask && requestedTask.subjectId === initialSubject?.id ? requestedTask : null;
  const parsedGoalMinutes = Number(query.goalMinutes);
  const initialGoalMinutes = Number.isInteger(parsedGoalMinutes) && parsedGoalMinutes >= 5 && parsedGoalMinutes <= 180
    ? parsedGoalMinutes
    : undefined;
  if (activeSession && activeSession.activityMode !== "FREE_STUDY") {
    redirect(withReturnTo(activitySourcePath(activeSession), returnTo));
  }
  if (activeSession) {
    const session = await getStudySessionById(activeSession.id, user.id);
    if (!session) redirect("/focus");
    const evidenceReceipts = await listStudySessionEvidenceReceipts(session.id, user.id);
    return (
      <PageFrame variant="workspace-full">
        <FocusSessionClient
          key={`${user.id}:${session.id}`}
          userId={user.id}
          session={session}
          activeConflictId={null}
          returnTo={returnTo}
          initialNow={new Date().toISOString()}
          initialEvidenceReceipts={evidenceReceipts}
          contextOptions={{ tasks, syllabusNodes, knowledgePoints }}
          embeddedInWorkbench
        />
      </PageFrame>
    );
  }
  const launcher = (
      <FocusLauncher
        subjects={subjects}
        userId={user.id}
        returnTo={returnTo}
        initialNow={new Date().toISOString()}
        contextOptions={{ tasks, syllabusNodes, knowledgePoints }}
        launcherSummary={launcherSummary}
        commandMode={query.mode === "now" ? "now" : undefined}
        commandText={query.command}
        initialSubjectId={initialSubject?.id}
        initialTaskId={matchingTask?.id}
        initialGoalMinutes={initialGoalMinutes}
        initialStartSource={query.source === "recovery" ? "RECOVERY" : undefined}
        attemptedRecoveryId={query.resumeSessionId}
      />
  );
  const recovery = await loadFocusEvidenceRecovery(user.id, typeof query.resumeSessionId === "string" ? query.resumeSessionId : undefined);
  return (
    <PageFrame variant="workspace-full">
      {recovery ? (
        <FocusEvidenceRecovery key={`${user.id}:${recovery.session.id}`} userId={user.id} sessionId={recovery.session.id} fallback={launcher}>
          <FocusSessionClient
            key={`${user.id}:${recovery.session.id}`}
            userId={user.id} session={recovery.session} initialEvidenceReceipts={recovery.receipts}
            activeConflictId={null} returnTo={returnTo} initialNow={new Date().toISOString()}
            contextOptions={{ tasks, syllabusNodes, knowledgePoints }} embeddedInWorkbench
          />
        </FocusEvidenceRecovery>
      ) : launcher}
    </PageFrame>
  );
}
