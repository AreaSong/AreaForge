import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { prisma } from '../../../packages/db/src/index';
import { seedSubjectMergePair, addTargetReferenceWeight } from '../../../scripts/quality/v13-subject-merge-runtime-fixture';
import { createStudyTask } from '../../../apps/web/lib/study/task-command-service';
import { startStudySession } from '../../../apps/web/lib/study/session-lifecycle-service';
import { endStudySession } from '../../../apps/web/lib/study/session-command-service';
import { listSubjectDuplicatePreviews } from '../../../apps/web/lib/study/subject-duplicate-query-service';
import { mergeWorkspaceSubjects } from '../../../apps/web/lib/study/subject-merge-service';
import { listRecentSubjectMergeOperations, undoWorkspaceSubjectMerge } from '../../../apps/web/lib/study/subject-merge-undo-service';
const records: unknown[]=[];
async function createPair(label:string) {
  const pair=await seedSubjectMergePair(label);
  await addTargetReferenceWeight(pair,3);
  const task=await createStudyTask({idempotencyKey:randomUUID(),subjectId:pair.sourceSubjectId,title:'撤销关联一致性',type:'study',priority:'medium',estimatedMinutes:5},pair.actorId);
  const preview=(await listSubjectDuplicatePreviews(pair.actorId,pair.workspaceId))[0]!;
  const merged=await mergeWorkspaceSubjects(pair.actorId,{workspaceId:pair.workspaceId,targetSubjectId:pair.targetSubjectId,sourceSubjectIds:[pair.sourceSubjectId],snapshotHash:preview.snapshotHash,expectedWorkspaceRevision:preview.workspaceRevision,idempotencyKey:randomUUID(),confirm:true});
  return {pair,task,merged};
}
async function undo(pair:Awaited<ReturnType<typeof seedSubjectMergePair>>) {
  const operation=(await listRecentSubjectMergeOperations(pair.actorId,pair.workspaceId))[0]!;
  return undoWorkspaceSubjectMerge(pair.actorId,{workspaceId:pair.workspaceId,operationId:operation.id,expectedWorkspaceRevision:operation.workspaceRevision,undoSnapshotHash:operation.undoSnapshotHash,idempotencyKey:randomUUID(),confirm:true});
}
try {
  const db=(await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0]!.name;
  assert.equal(db,'areaforge_test_v13subjectmerge_20261005_current');
  const a=await createPair('completed-child');
  const running=await startStudySession({idempotencyKey:randomUUID(),taskId:a.task.id},a.pair.actorId);
  const waitStartedAt=Date.now();
  await new Promise(resolve=>setTimeout(resolve,65_000));
  const closing=await endStudySession(running.id,{mode:'prepare',expectedStatus:'running',expectedUpdatedAt:running.updatedAt,idempotencyKey:randomUUID(),producedNote:false,producedMistake:false,completeTask:false},a.pair.actorId);
  await endStudySession(running.id,{mode:'complete',expectedStatus:'closing',expectedUpdatedAt:closing.updatedAt,idempotencyKey:randomUUID(),qualityScore:4,isEffective:true,understandingLevel:'清晰',minimalOutput:'完成合并撤销回归',nextAction:'继续下一任务',producedNote:false,producedMistake:false,completeTask:false},a.pair.actorId);
  let undoError:string|null=null;
  try {await undo(a.pair);}catch(e){undoError=e instanceof Error?e.message:String(e);}
  const storedTask=await prisma.studyTask.findUniqueOrThrow({where:{id:a.task.id}});
  const storedSession=await prisma.studySession.findUniqueOrThrow({where:{id:running.id}});
  records.push({id:'post_merge_completed_session_undo',pass:undoError!==null||storedTask.subjectId===storedSession.subjectId,undoError,realWaitMilliseconds:Date.now()-waitStartedAt,taskSubjectId:storedTask.subjectId,sessionSubjectId:storedSession.subjectId,sessionStatus:storedSession.status,taskId:storedSession.taskId});
  const b=await createPair('mapping-integrity');
  const event=await prisma.auditEvent.findUniqueOrThrow({where:{id:b.merged.operationId}});
  const original=structuredClone(event.metadata) as Record<string,any>;
  const changed=structuredClone(original); changed.sourceMapping.studyTasks=[];
  await prisma.auditEvent.update({where:{id:event.id},data:{metadata:changed}});
  const listed=(await listRecentSubjectMergeOperations(b.pair.actorId,b.pair.workspaceId))[0]!;
  let corruptUndoError:string|null=null;
  try {await undo(b.pair);}catch(e){corruptUndoError=e instanceof Error?e.message:String(e);}
  const corruptTask=await prisma.studyTask.findUniqueOrThrow({where:{id:b.task.id}});
  const source=await prisma.subject.findUniqueOrThrow({where:{id:b.pair.sourceSubjectId}});
  records.push({id:'mapping_hash_integrity',pass:corruptUndoError!==null,listedStatus:listed.status,undoError:corruptUndoError,originalScopeHash:original.scopeHash,modifiedScopeHash:changed.scopeHash,originalTaskMappingCount:original.sourceMapping.studyTasks.length,modifiedTaskMappingCount:0,sourceArchived:source.archivedAt!==null,taskStillTarget:corruptTask.subjectId===b.pair.targetSubjectId,evidenceClass:'isolated database corruption fixture; no browser attack path'});
  writeFileSync('output/playwright/v13-local-acceptance-20261005/merge-regressions.json',JSON.stringify(records,null,2));
  console.log(JSON.stringify(records,null,2));
  if(records.some((x:any)=>!x.pass)) process.exitCode=1;
} finally {await prisma.$disconnect();}
