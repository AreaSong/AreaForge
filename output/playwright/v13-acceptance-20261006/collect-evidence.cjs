const fs=require('node:fs');
const assert=require('node:assert/strict');
const e=require('./environment.cjs');
const actor='v13-20261006-journey';
const queries={
 accounts:`SELECT u.id AS actor,(SELECT count(*)::int FROM "ExamWorkspace" w WHERE w."userId"=u.id) AS workspaces,(SELECT count(*)::int FROM "StudyTask" t WHERE t."ownerUserId"=u.id) AS tasks,(SELECT count(*)::int FROM "DailyReview" d WHERE d."ownerUserId"=u.id) AS reviews,(SELECT count(*)::int FROM "Note" n WHERE n."ownerUserId"=u.id) AS notes FROM "User" u ORDER BY u.id`,
 workspaces:`SELECT id,"userId",name,"targetExamDate"::text,revision FROM "ExamWorkspace" ORDER BY id`,
 groups:`SELECT g.id,g.name,g."stableKey",g."sortOrder",g."archivedAt"::text,w."userId" AS owner FROM "SubjectGroup" g JOIN "ExamWorkspace" w ON w.id=g."workspaceId" ORDER BY w."userId",g."sortOrder"`,
 subjects:`SELECT s.id,s.name,s."stableKey",s."legacyCode",s."sortOrder",s."groupId",s."archivedAt"::text,w."userId" AS owner FROM "Subject" s JOIN "ExamWorkspace" w ON w.id=s."workspaceId" ORDER BY w."userId",s."sortOrder"`,
 journeyTasks:`SELECT id,title,type,status,"actualMinutes","subjectId" FROM "StudyTask" WHERE "ownerUserId"='${actor}'`,
 journeySessions:`SELECT id,"userId",status,"effectiveMinutes","isEffective","startedAt"::text,"endedAt"::text,"accumulatedPauseSeconds","taskId","subjectId","producedNote" FROM "StudySession" WHERE "userId"='${actor}'`,
 journeyNotes:`SELECT id,title,"subjectId","taskId","revision","archivedAt"::text FROM "Note" WHERE "ownerUserId"='${actor}' ORDER BY id`,
 journeyReviews:`SELECT id,"ownerUserId","reviewDate"::text,"totalMinutes","effectiveMinutes","revision" FROM "DailyReview" WHERE "ownerUserId"='${actor}'`,
 journeyCheckIn:`SELECT "studyDate"::text,"workspaceId","totalMinutes","effectiveMinutes","effectiveSessionCount","taskCompletionRate","reviewSubmitted","completedMinimumAction","minimumActionSource" FROM "CheckIn" WHERE "ownerUserId"='${actor}'`,
 inbox:`SELECT "ownerUserId","originType",count(*)::int FROM "PlanInboxItem" WHERE "ownerUserId"='${actor}' GROUP BY "ownerUserId","originType"`,
 audits:`SELECT "actorId",action,count(*)::int FROM "AuditEvent" GROUP BY "actorId",action ORDER BY "actorId",action`,
 resources:`SELECT id,"ownerUserId",title,category,revision FROM "StudyResource" ORDER BY id`,
 activeSessions:`SELECT count(*)::int AS count FROM "StudySession" WHERE status IN ('RUNNING','PAUSED','CLOSING')`,
 migrations:`SELECT migration_name,checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name`,
};
(async()=>{const x=await e.connect(e.readPrivate());try{
 const result={at:new Date().toISOString(),database:e.databases[0],evidenceClass:'read-only SQL after actual browser actions',queries};
 for(const [k,q] of Object.entries(queries))result[k]=(await x.query(q)).rows;
 const a=result.accounts.find(a=>a.actor===actor);assert.equal(a.workspaces,1);assert.equal(a.tasks,1);assert.equal(a.reviews,1);assert.equal(a.notes,2);
 assert.equal(result.journeyTasks[0].status,'DONE');assert.equal(result.journeyTasks[0].actualMinutes,2);
 assert.equal(result.journeySessions.length,1);assert.equal(result.journeySessions[0].status,'COMPLETED');assert.equal(result.journeySessions[0].effectiveMinutes,2);
 assert.ok(result.journeyNotes.every(n=>n.taskId===result.journeyTasks[0].id&&n.subjectId===result.journeyTasks[0].subjectId));
 assert.ok(result.journeyCheckIn.some(c=>c.effectiveMinutes===2&&c.effectiveSessionCount===1&&c.reviewSubmitted&&c.taskCompletionRate===1));
 assert.equal(result.activeSessions[0].count,0);assert.equal(result.migrations.length,55);
 fs.writeFileSync(e.out+'/database-evidence.json',JSON.stringify(result,null,2));console.log(JSON.stringify({pass:true,journey:a,sessions:result.journeySessions,checkIn:result.journeyCheckIn,activeSessions:result.activeSessions}));
}finally{await x.end();}})().catch(err=>{console.error(err.message);process.exitCode=1;});
