SELECT json_build_object(
  'workspaces',(SELECT count(*) FROM "ExamWorkspace" WHERE "userId"='v13-2006-journey'),
  'groups',(SELECT count(*) FROM "SubjectGroup" WHERE "workspaceId" IN (SELECT id FROM "ExamWorkspace" WHERE "userId"='v13-2006-journey')),
  'subjects',(SELECT json_agg(json_build_object('name',name,'legacyCode',"legacyCode",'archived',"archivedAt" IS NOT NULL)) FROM "Subject" WHERE "workspaceId" IN (SELECT id FROM "ExamWorkspace" WHERE "userId"='v13-2006-journey')),
  'tasks',(SELECT json_agg(json_build_object('status',status,'actualMinutes',"actualMinutes")) FROM "StudyTask" WHERE "ownerUserId"='v13-2006-journey'),
  'sessions',(SELECT json_agg(json_build_object('id',id,'status',status,'effectiveMinutes',"effectiveMinutes",'isEffective',"isEffective",'startedAt',"startedAt"::text,'endedAt',"endedAt"::text,'pauseSeconds',"accumulatedPauseSeconds")) FROM "StudySession" WHERE "userId"='v13-2006-journey'),
  'notes',(SELECT count(*) FROM "Note" WHERE "ownerUserId"='v13-2006-journey'),
  'reviews',(SELECT count(*) FROM "DailyReview" WHERE "ownerUserId"='v13-2006-journey'),
  'checkIn',(SELECT json_agg(json_build_object('minimum',"completedMinimumAction",'effectiveMinutes',"effectiveMinutes",'sessions',"effectiveSessionCount",'reviewSubmitted',"reviewSubmitted")) FROM "CheckIn" WHERE "ownerUserId"='v13-2006-journey'),
  'evidenceReceipts',(SELECT count(*) FROM "AuditEvent" WHERE "actorId"='v13-2006-journey' AND action='STUDY_SESSION_EVIDENCE_LINKED')
) AS journey;
