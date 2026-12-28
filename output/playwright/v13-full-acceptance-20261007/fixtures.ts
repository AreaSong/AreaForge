import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {prisma} from '../../../packages/db/src/index';
import {seedCompleteSubjectMergeGraph} from '../../../scripts/quality/v13-subject-merge-runtime-fixture';
const db=(await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0]!.name;
assert.equal(db,'areaforge_test_v13journey_20261007_full');
const out='output/playwright/v13-full-acceptance-20261007';
try {
 const actorId='v13-full-20261007-templates';
 const w=await prisma.examWorkspace.findFirstOrThrow({where:{userId:actorId}});
 const subjects=await prisma.subject.findMany({where:{workspaceId:w.id,name:'可编辑算法结构'},orderBy:{createdAt:'asc'}});
 if(process.argv[2]==='merge') {
   assert.equal(subjects.length,2);
   const result=await seedCompleteSubjectMergeGraph({actorId,workspaceId:w.id,targetSubjectId:subjects[0]!.id,sourceSubjectId:subjects[1]!.id});
   const {privateMarker,...safe}=result;writeFileSync(out+'/merge-fixture.json',JSON.stringify(safe,null,2));
   console.log(JSON.stringify({fixture:'merge',...safe,evidenceClass:'synthetic fixture; not product operation'}));
 } else if(process.argv[2]==='legacy') {
   const tasks=[];
   for(const type of ['focus','legacy_unknown']) tasks.push(await prisma.studyTask.create({data:{ownerUserId:actorId,subjectId:subjects[0]!.id,title:'历史类型验收 '+type,type,status:'TODO',priority:'MEDIUM',estimatedMinutes:10,plannedDate:new Date()},select:{id:true,type:true,title:true}}));
   const legacy=await prisma.subject.create({data:{stableKey:'legacy-v13-full-20261007-ds',legacyCode:'DATA_STRUCTURE',name:'旧数据结构',color:'#35d7c5',sortOrder:10}});
   await prisma.auditEvent.create({data:{actorId:'v13-full-20261007-longname',action:'SUBJECT_CREATED',entityType:'Subject',entityId:legacy.id}});
   writeFileSync(out+'/legacy-fixture.json',JSON.stringify({tasks,legacySubject:legacy.id},null,2));
   console.log(JSON.stringify({tasks,legacySubject:legacy.id,evidenceClass:'synthetic historical fixture; not product operation'}));
 } else throw Error('Unknown fixture mode');
} finally {await prisma.$disconnect();}
