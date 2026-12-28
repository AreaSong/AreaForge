import assert from 'node:assert/strict';
import {prisma} from '../../../packages/db/src/index';
const actorId='v13-2006-merge';
try{
 assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0].name,'areaforge_test_v13journey_20261005_2006');
 const w=await prisma.examWorkspace.findFirstOrThrow({where:{userId:actorId,stableKey:'merge-browser'}});
 await prisma.workspaceMembership.upsert({where:{workspaceId_userId:{workspaceId:w.id,userId:actorId}},create:{workspaceId:w.id,userId:actorId,role:'OWNER',status:'ACTIVE'},update:{}});
 console.log(JSON.stringify({fixtureCorrection:'missing owner membership',workspaceId:w.id,productAuthorizationChanged:false}));
}finally{await prisma.$disconnect();}
