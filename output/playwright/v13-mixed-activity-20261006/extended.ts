import assert from 'node:assert/strict';
import {mock} from 'node:test';
import {readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {prisma} from '../../../packages/db/src/index';
import {getStudyDayRange} from '../../../apps/web/lib/study/date';
import {getTodayDashboard} from '../../../apps/web/lib/study/dashboard-query-service';
import {getAnalyticsSummary} from '../../../apps/web/lib/study/analytics-service';
import {getAppShellStatus} from '../../../apps/web/lib/study/app-shell-service';
import {refreshWorkspaceCheckInSnapshotForDate} from '../../../apps/web/lib/study/check-in-service';
import {createDailyReview,getDailyReview,saveTodayReview,updateDailyReview} from '../../../apps/web/lib/study/daily-review-service';
import {getDailyReviewFacts} from '../../../apps/web/lib/study/daily-review-facts-service';
import {linkStudySessionEvidence} from '../../../apps/web/lib/study/session-command-service';

const out='output/playwright/v13-mixed-activity-20261006',actor='v13-2006-empty';
const f=JSON.parse(readFileSync(out+'/fixture.json','utf8'));
const results:Array<Record<string,unknown>>=[];
const dayMs=86400000,start=getStudyDayRange(new Date(f.cases[0].date)).start;
const content={summary:'历史冻结验证',keepAction:'保留原回执',tomorrowMinimum:'显式编辑才重算'};
try{
 assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0].name,'areaforge_test_v13journey_20261005_2006');
 const archived=await prisma.subject.findFirstOrThrow({where:{workspaceId:f.workspaceId,stableKey:'archived'}});
 async function add(label:string,offset:number,minutes:number,kind:'STUDY'|'REVIEW'|'TEST',extra={}){
  const began=new Date(start.getTime()+offset*dayMs+8*3600000);
  return prisma.studySession.create({data:{id:'mixed-ext-'+label,userId:actor,workspaceId:f.workspaceId,subjectId:f.subjectId,status:'COMPLETED',
    activityKind:kind,activityMode:kind==='STUDY'?'FREE_STUDY':kind==='REVIEW'?'RETEST':'SIMULATION',startedAt:began,endedAt:new Date(began.getTime()+minutes*60000),
    effectiveMinutes:minutes,isEffective:true,isLowConversion:false,...extra}});
 }
 await add('study',-20,6,'STUDY');await add('low',-20,2,'STUDY',{isEffective:false,isLowConversion:true});await add('archived',-20,3,'STUDY',{subjectId:archived.id});
 await add('review',-20,15,'REVIEW');await add('test',-20,25,'TEST');await add('canceled',-20,200,'STUDY',{status:'CANCELED'});
 await add('review-only',-21,30,'REVIEW');await add('test-only',-22,35,'TEST');
 for(const [name,offset,total,effective,count] of [['mixed',-20,11,9,2],['review',-21,0,0,0],['test',-22,0,0,0]] as const){
  const date=new Date(start.getTime()+offset*dayMs);
  assert.equal(await prisma.checkIn.count({where:{ownerUserId:actor,workspaceId:f.workspaceId,studyDate:date}}),0);
  const dashboard=await getTodayDashboard(actor,date),analytics=await getAnalyticsSummary(date,actor);
  assert.equal(dashboard.metrics.todayMinutes,total);assert.equal(dashboard.metrics.effectiveMinutes,effective);assert.equal(dashboard.checkIn.effectiveSessionCount,count);
  assert.equal(analytics.totals.todayMinutes,total);assert.equal(analytics.totals.todayEffectiveMinutes,effective);
  await prisma.$transaction(tx=>refreshWorkspaceCheckInSnapshotForDate(actor,f.workspaceId,date,tx));
  const withSnapshot=await getTodayDashboard(actor,date),analyticsWithSnapshot=await getAnalyticsSummary(date,actor);
  assert.equal(withSnapshot.metrics.effectiveMinutes,effective);assert.equal(analyticsWithSnapshot.totals.todayEffectiveMinutes,effective);
  assert.equal(analyticsWithSnapshot.totals.todayMinutes,total);
  const activity=analytics.daily.at(-1)!.activity;
  if(name==='mixed'){assert.equal(activity.totalMinutes,51);assert.equal(activity.reviewMinutes,15);assert.equal(activity.testMinutes,25);}
  results.push({name:'dashboard-analytics-'+name,total,effective,count,withoutAndWithSnapshot:true,activity});
 }
 const historyDate=new Date(start.getTime()-20*dayMs),input={...content,idempotencyKey:randomUUID()};
 const original=await createDailyReview(input,actor,historyDate);assert.equal(original.totalMinutes,11);
 await add('later-study',-20,7,'STUDY');
 assert.equal((await getDailyReviewFacts(actor,historyDate)).totalMinutes,18);
 assert.equal((await getDailyReview(actor,historyDate))?.totalMinutes,11);
 assert.deepEqual(await createDailyReview(input,actor,historyDate),original);
 const changedInput={...content,idempotencyKey:randomUUID(),expectedRevision:original.revision};
 const changed=await updateDailyReview(original.id,changedInput,actor);assert.equal(changed.totalMinutes,18);assert.equal(changed.effectiveMinutes,16);
 assert.deepEqual(await updateDailyReview(original.id,changedInput,actor),changed);
 results.push({name:'frozen-read-and-create-update-replay',frozen:11,currentFacts:18,explicitUpdated:changed.totalMinutes});
 const todayInput={...content,idempotencyKey:randomUUID()};const saved=await saveTodayReview(todayInput,actor);
 assert.equal(saved.totalMinutes,29);assert.equal(saved.effectiveMinutes,24);assert.deepEqual(await saveTodayReview(todayInput,actor),saved);
 results.push({name:'save-today-replay',total:saved.totalMinutes,effective:saved.effectiveMinutes});
 const reviewSession=await prisma.studySession.findFirstOrThrow({where:{userId:actor,workspaceId:f.workspaceId,activityKind:'REVIEW',startedAt:{gte:start,lt:new Date(start.getTime()+dayMs)}}});
 const testSession=await prisma.studySession.findFirstOrThrow({where:{userId:actor,workspaceId:f.workspaceId,activityKind:'TEST',startedAt:{gte:start,lt:new Date(start.getTime()+dayMs)}}});
 const note=await prisma.note.create({data:{ownerUserId:actor,subjectId:f.subjectId,title:'非学习活动的独立证据',content:'不应因学习统计筛选丢失证据'}});
 for(const session of [reviewSession,testSession])await linkStudySessionEvidence(session.id,{idempotencyKey:randomUUID(),expectedCloseoutVersion:session.closeoutVersion,evidenceType:'note',evidenceId:note.id},actor);
 const facts=await getDailyReviewFacts(actor,start);assert.equal(facts.evidenceCounts.note,1);assert.equal(facts.effectiveMinutes,24);
 results.push({name:'review-test-evidence-preserved',evidence:1,effectiveMinutes:24});
 const otherActor='v13-2006-longname',other=await prisma.examWorkspace.findFirstOrThrow({where:{userId:otherActor,status:'ACTIVE'}});
 const subject=await prisma.subject.findFirstOrThrow({where:{workspaceId:other.id}}),tomorrow=new Date(start.getTime()+dayMs);
 assert.equal(await prisma.checkIn.count({where:{ownerUserId:otherActor,workspaceId:other.id,studyDate:start}}),0);
 await prisma.studySession.create({data:{userId:otherActor,workspaceId:other.id,subjectId:subject.id,status:'COMPLETED',startedAt:tomorrow,endedAt:new Date(tomorrow.getTime()+1800000),effectiveMinutes:30,isEffective:true}});
 await prisma.$transaction(tx=>refreshWorkspaceCheckInSnapshotForDate(otherActor,other.id,tomorrow,tx));
 mock.timers.enable({apis:['Date'],now:start.getTime()+21*3600000});
 try{const shell=await getAppShellStatus(otherActor);const closure=shell.lights.find(x=>x.kind==='todayClosure')!;assert.ok(closure.summary.includes('最低行动'));results.push({name:'shell-does-not-borrow-next-day',closure});}
 finally{mock.timers.reset();}
}finally{writeFileSync(out+'/extended-results.json',JSON.stringify(results,null,2));await prisma.$disconnect();}
console.log({passed:results.length,checks:results});
