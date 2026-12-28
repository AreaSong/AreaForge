import assert from 'node:assert/strict';
import { prisma } from '../../../packages/db/src/index';
import { writeFileSync } from 'node:fs';
try{
 assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0]!.name,'areaforge_test_v13journey_20261005_current');
 const actorId='v13-current-templates';
 const subject=await prisma.subject.findFirstOrThrow({where:{workspace:{userId:actorId},stableKey:'408-data-structure'}});
 const tasks=[];
 for(const type of ['focus','legacy_unknown']) tasks.push(await prisma.studyTask.create({data:{ownerUserId:actorId,subjectId:subject.id,title:'历史类型验收 '+type,type,status:'TODO',priority:'MEDIUM',estimatedMinutes:10,plannedDate:new Date()},select:{id:true,type:true,title:true}}));
 writeFileSync('output/playwright/v13-local-acceptance-20261005/legacy-fixture.json',JSON.stringify(tasks,null,2));
 console.log(JSON.stringify({evidenceClass:'synthetic historical fixture preparation only',tasks}));
}finally{await prisma.$disconnect();}
