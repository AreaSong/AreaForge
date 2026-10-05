import assert from 'node:assert/strict';
import { prisma } from '/Users/as/Ai-Project/project/AreaForge/packages/db/src/index.ts';
import { seedSubjectMergePair } from '/Users/as/Ai-Project/project/AreaForge/scripts/quality/v13-subject-merge-runtime-fixture.ts';
import { listSubjectDuplicatePreviews } from '/Users/as/Ai-Project/project/AreaForge/apps/web/lib/study/subject-duplicate-query-service.ts';
import { mergeWorkspaceSubjects } from '/Users/as/Ai-Project/project/AreaForge/apps/web/lib/study/subject-merge-service.ts';
import { createStudyTask } from '/Users/as/Ai-Project/project/AreaForge/apps/web/lib/study/task-command-service.ts';
async function main(){
const results=[];
for(const mode of ['same-key','different-key','new-reference','new-reference','new-reference']){
 const f=await seedSubjectMergePair('concurrent-'+mode); const p=(await listSubjectDuplicatePreviews(f.actorId,f.workspaceId))[0]!;
 const sources=p.subjects.map(x=>x.subject.id).filter(x=>x!==p.recommendedTargetId);
 const input={workspaceId:f.workspaceId,targetSubjectId:p.recommendedTargetId,sourceSubjectIds:sources,expectedWorkspaceRevision:p.workspaceRevision,snapshotHash:p.snapshotHash,idempotencyKey:'concurrent-'+mode,confirm:true as const};
 const second= mode==='new-reference'?()=>createStudyTask({idempotencyKey:'race-task-'+f.workspaceId,subjectId:sources[0]!,title:'并发新引用',type:'study',priority:'medium',estimatedMinutes:5},f.actorId):()=>mergeWorkspaceSubjects(f.actorId,{...input,idempotencyKey:mode==='same-key'?input.idempotencyKey:input.idempotencyKey+'-other'});
 const r=await Promise.allSettled([mergeWorkspaceSubjects(f.actorId,input),second()]);
 assert.ok(r.some(x=>x.status==='fulfilled')); for(const item of r)if(item.status==='rejected')assert.ok(['SUBJECT_MERGE_RETRY_REQUIRED','SUBJECT_MERGE_SNAPSHOT_CONFLICT','SUBJECT_ARCHIVED'].includes(item.reason?.code),String(item.reason));
 const dangling=await prisma.studyTask.count({where:{subject:{workspaceId:f.workspaceId,archivedAt:{not:null}}}});
  
 if(mode!=='new-reference'){
 const events=await prisma.auditEvent.count({where:{actorId:f.actorId,action:'SUBJECT_MERGE_CONFIRMED'}});assert.equal(events,1);
 }
 results.push({mode,outcomes:r.map(x=>x.status==='fulfilled'?'success':String(x.reason?.code||x.reason?.message)),dangling});
}
console.log(JSON.stringify({pass:results.filter(r=>r.dangling===0).length,fail:results.filter(r=>r.dangling>0).length,results},null,2));}
main().finally(()=>prisma.$disconnect());
