SELECT u.id AS actor,
 (SELECT count(*)::int FROM "ExamWorkspace" w WHERE w."userId"=u.id) AS workspaces,
 (SELECT count(*)::int FROM "Subject" s JOIN "ExamWorkspace" w ON w.id=s."workspaceId" WHERE w."userId"=u.id) AS subjects,
 (SELECT count(*)::int FROM "StudyTask" t WHERE t."ownerUserId"=u.id) AS tasks,
 (SELECT count(*)::int FROM "DailyReview" d WHERE d."ownerUserId"=u.id) AS reviews,
 (SELECT count(*)::int FROM "Note" n WHERE n."ownerUserId"=u.id) AS notes
 FROM "User" u ORDER BY u.id;
SELECT id,"userId",status,"effectiveMinutes","isEffective","startedAt"::text,"endedAt"::text,"taskId","subjectId","producedNote","producedMistake"
 FROM "StudySession" WHERE "userId"='v13-current-journey' ORDER BY "startedAt";
SELECT t.id,t.title,t.status,t."actualMinutes",s.name AS subject
 FROM "StudyTask" t JOIN "Subject" s ON s.id=t."subjectId" WHERE t."ownerUserId"='v13-current-journey';
SELECT "ownerUserId","reviewDate"::text,count(*)::int FROM "DailyReview"
 GROUP BY "ownerUserId","reviewDate" ORDER BY "ownerUserId";
SELECT "ownerUserId","originType",count(*)::int FROM "PlanInboxItem"
 WHERE "ownerUserId"='v13-current-journey' GROUP BY "ownerUserId","originType";
SELECT count(*)::int AS completed_migrations FROM _prisma_migrations WHERE finished_at IS NOT NULL;
SELECT count(*)::int AS active_sessions FROM "StudySession" WHERE status IN ('RUNNING','PAUSED','CLOSING');
SELECT action,count(*)::int FROM "AuditEvent" WHERE action LIKE 'SUBJECT%MERGE%' GROUP BY action;
