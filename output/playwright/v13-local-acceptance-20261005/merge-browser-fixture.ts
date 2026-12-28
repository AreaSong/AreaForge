import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { prisma } from '../../../packages/db/src/index';
import { seedCompleteSubjectMergeGraph } from '../../../scripts/quality/v13-subject-merge-runtime-fixture';
const db=(await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0]!.name;
assert.equal(db,'areaforge_test_v13journey_20261005_current');
try {
 const actorId='v13-current-templates';
 const w=await prisma.examWorkspace.findFirstOrThrow({where:{userId:actorId}});
 const subjects=await prisma.subject.findMany({where:{workspaceId:w.id,name:'可编辑算法结构'},orderBy:{createdAt:'asc'}});
 assert.equal(subjects.length,2);
 const result=await seedCompleteSubjectMergeGraph({actorId,workspaceId:w.id,targetSubjectId:subjects[0].id,sourceSubjectId:subjects[1].id});
 const {privateMarker,...safe}=result;
 writeFileSync('output/playwright/v13-local-acceptance-20261005/merge-browser-fixture.json',JSON.stringify(safe,null,2));
 console.log(JSON.stringify({actorId,workspaceId:w.id,targetSubjectId:subjects[0].id,sourceSubjectId:subjects[1].id,sourceIds:result.sourceIds,evidenceClass:'direct synthetic fixture preparation only; not product operation success'},null,2));
} finally {await prisma.$disconnect();}
