import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {prisma} from '../../../packages/db/src/index';
import {seedCompleteSubjectMergeGraph} from '../../../scripts/quality/v13-subject-merge-runtime-fixture';
assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0].name,'areaforge_test_v13journey_20261005_2006');
try{
  const actorId='v13-2006-merge';
  assert.equal(await prisma.examWorkspace.count({where:{userId:actorId}}),0);
  const w=await prisma.examWorkspace.create({data:{userId:actorId,stableKey:'merge-browser',name:'本轮合并界面验证',status:'ACTIVE'}});
  await prisma.workspaceMembership.create({data:{workspaceId:w.id,userId:actorId,role:'OWNER',status:'ACTIVE'}});
  const target=await prisma.subject.create({data:{workspaceId:w.id,stableKey:'math-main',name:'数学',color:'#14b8a6',sortOrder:1}});
  const source=await prisma.subject.create({data:{workspaceId:w.id,stableKey:'math-old',name:' 数学 ',color:'#64748b',sortOrder:2}});
  const f=await seedCompleteSubjectMergeGraph({actorId,workspaceId:w.id,targetSubjectId:target.id,sourceSubjectId:source.id});
  const {privateMarker,...safe}=f;
  writeFileSync('output/playwright/v13-consistency-fixes-20261005/browser-fixture.json',JSON.stringify(safe,null,2));
  console.log(JSON.stringify({actorId,workspaceId:w.id,taskId:f.sourceIds.task,kind:'synthetic preparation, not product operation success'}));
}finally{await prisma.$disconnect();}
