import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {prisma} from '../../../packages/db/src/index';
import {getFocusLauncherSummary,listSubjects} from '../../../apps/web/lib/study/study-query-service';
import {getActionCenterToday} from '../../../apps/web/lib/study/action-center-service';
import {updateWorkspaceSubject} from '../../../apps/web/lib/study/exam-workspace-service';
import {getStudyDayRange} from '../../../apps/web/lib/study/date';
const actor='v13-full-20261006-longname';
try {
 assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0].name,'areaforge_test_v13journey_20261006_full');
 assert.equal(await prisma.examWorkspace.count({where:{userId:actor}}),0,'Refuse replacing an existing fixture');
 const w=await prisma.examWorkspace.create({data:{userId:actor,stableKey:'focus-statistics-fix',name:'混合活动统计合成夹具',status:'ACTIVE'}});
 const s=await prisma.subject.create({data:{workspaceId:w.id,stableKey:'mixed',name:'混合活动科目',color:'#14b8a6'}});
 await prisma.subject.create({data:{workspaceId:w.id,stableKey:'empty',name:'无记录科目',color:'#38bdf8'}});
 const day=getStudyDayRange();const startedAt=new Date(day.start.getTime()+3600000);
 for(const [activityKind,activityMode,effectiveMinutes,isEffective]of [['STUDY','FREE_STUDY',12,true],['STUDY','FREE_STUDY',5,false],['REVIEW','KNOWLEDGE_REVIEW',60,true],['TEST','SIMULATION',90,true]] as const){
  await prisma.studySession.create({data:{userId:actor,workspaceId:w.id,subjectId:s.id,status:'COMPLETED',activityKind,activityMode,effectiveMinutes,isEffective,startedAt,endedAt:new Date(startedAt.getTime()+effectiveMinutes*60000)}});
 }
 const check=async()=>{const focus=await getFocusLauncherSummary(actor);const today=await getActionCenterToday(actor);assert.equal(focus.todayMinutes,17);assert.equal(focus.todaySessionsCount,2);assert.equal(focus.subjectWeeklyStats[s.id].weeklyMinutes,17);assert.deepEqual(today.learningLoop.subjectMinutes,[{subjectId:s.id,title:s.name,effectiveMinutes:12}]);return{focusMinutes:focus.todayMinutes,focusSessions:focus.todaySessionsCount,chartMinutes:today.learningLoop.subjectMinutes,streakDays:focus.streakDays};};
 const before=await check();await updateWorkspaceSubject(actor,w.id,s.id,{expectedWorkspaceRevision:w.revision,archived:true});const archived=await check();assert.ok(!(await listSubjects(actor)).some(x=>x.id===s.id));
 const current=await prisma.examWorkspace.findUniqueOrThrow({where:{id:w.id}});await updateWorkspaceSubject(actor,w.id,s.id,{expectedWorkspaceRevision:current.revision,archived:false});const restored=await check();
 const result={pass:true,evidence:'Synthetic persisted activity inputs, real service queries and archive/restore commands; not a real timed journey',actor,workspaceId:w.id,subjectId:s.id,before,archived,restored};writeFileSync('output/playwright/v13-failed-item-fixes-20261006/focus-statistics-runtime.json',JSON.stringify(result,null,2));console.log(result);
}finally{await prisma.$disconnect()}
