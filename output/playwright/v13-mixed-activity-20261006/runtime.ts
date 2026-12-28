import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {prisma,type Prisma} from '../../../packages/db/src/index';
import {createExamWorkspace} from '../../../apps/web/lib/study/exam-workspace-service';
import {getStudyDayRange} from '../../../apps/web/lib/study/date';
import {getActionCenterToday} from '../../../apps/web/lib/study/action-center-service';
import {getDailyReviewFacts} from '../../../apps/web/lib/study/daily-review-facts-service';
import {createDailyReview,updateDailyReview,saveTodayReview} from '../../../apps/web/lib/study/daily-review-service';
import {refreshWorkspaceCheckInSnapshotForDate} from '../../../apps/web/lib/study/check-in-service';

const out='output/playwright/v13-mixed-activity-20261006';
const actor='v13-2006-empty',otherActor='v13-2006-longname';
const content={summary:'混合活动统计专项',keepAction:'分别核对学习、复习和检验',tomorrowMinimum:'按独立活动口径继续学习'};
const dayMs=86400000;
type Fixture={workspaceId:string;subjectId:string;day:string;cases:Array<{name:string;date:string;total:number;effective:number;count:number;low:number}>};
const metricKeys=['totalMinutes','effectiveMinutes','effectiveSessionCount','lowConversionCount'] as const;
function metrics(x:Record<string,unknown>){return Object.fromEntries(metricKeys.map(k=>[k,x[k]]));}

async function seed(){
 if(existsSync(out+'/fixture.json')){
  const prior=JSON.parse(readFileSync(out+'/fixture.json','utf8'));
  assert.equal((await prisma.examWorkspace.findUniqueOrThrow({where:{id:prior.workspaceId}})).stableKey,'mixed-activity-20261006','refuse replacing completed clean fixture');
  writeFileSync(out+'/seed-interruption.json',JSON.stringify({reason:'First attempt stopped on CANCELED spelling; retry lacked stableKey in subject selection and created duplicate samples. All rows retained in prior workspace.',prior},null,2));
 }
 assert.equal(await prisma.examWorkspace.count({where:{userId:actor,stableKey:{notIn:['mixed-activity-20261006','mixed-activity-clean-20261006','mixed-inactive']}}}),0,'refuse unrelated account data');
 assert.equal(await prisma.examWorkspace.count({where:{userId:otherActor,stableKey:{not:'mixed-control-20261006'}}}),0,'refuse unrelated control data');
 const w=await createExamWorkspace(actor,{stableKey:'mixed-activity-clean-20261006',name:'混合活动统计验证',activate:true,subjects:[{stableKey:'mixed',name:'混合统计科目',color:'#14b8a6',sortOrder:10}]});
 const other=await createExamWorkspace(otherActor,{stableKey:'mixed-control-20261006',name:'统计隔离对照',activate:true,subjects:[{stableKey:'control',name:'对照科目',color:'#64748b',sortOrder:10}]});
 const subject=await prisma.subject.findFirstOrThrow({where:{workspaceId:w.id,stableKey:'mixed'}});
 const otherSubject=await prisma.subject.findFirstOrThrow({where:{workspaceId:other.id,stableKey:'control'}});
 const archived=await prisma.subject.findFirst({where:{workspaceId:w.id,stableKey:'archived'}})??await prisma.subject.create({data:{workspaceId:w.id,stableKey:'archived',name:'归档学习科目',color:'#64748b',archivedAt:new Date()}});
 const inactive=await prisma.examWorkspace.findFirst({where:{userId:actor,stableKey:'mixed-inactive'}})??await prisma.examWorkspace.create({data:{userId:actor,stableKey:'mixed-inactive',name:'非当前工作区',status:'ARCHIVED'}});
 const inactiveSubject=await prisma.subject.findFirst({where:{workspaceId:inactive.id,stableKey:'inactive'}})??await prisma.subject.create({data:{workspaceId:inactive.id,stableKey:'inactive',name:'非当前科目',color:'#64748b'}});
 const start=getStudyDayRange().start;
 const cases=[{name:'mixed',offset:0,total:29,effective:24,count:2,low:1},{name:'review-only',offset:-1,total:0,effective:0,count:0,low:0},
 {name:'test-only',offset:-2,total:0,effective:0,count:0,low:0},{name:'study-only',offset:-3,total:12,effective:10,count:1,low:1},
 {name:'empty',offset:-4,total:0,effective:0,count:0,low:0},{name:'boundary-before',offset:-10,total:3,effective:3,count:1,low:0},{name:'boundary-after',offset:-9,total:6,effective:6,count:1,low:0}];
 async function session(offset:number,minutes:number,kind:'STUDY'|'REVIEW'|'TEST',mode:'FREE_STUDY'|'KNOWLEDGE_REVIEW'|'RETEST'|'SIMULATION',extra:Partial<Prisma.StudySessionUncheckedCreateInput>={}){
  const startedAt=new Date(start.getTime()+offset*dayMs+8*3600000);
  const data:Prisma.StudySessionUncheckedCreateInput={userId:actor,workspaceId:w.id,subjectId:subject.id,activityKind:kind,activityMode:mode,status:'COMPLETED',
   startedAt,endedAt:new Date(startedAt.getTime()+minutes*60000),effectiveMinutes:minutes,isEffective:true,isLowConversion:false,...extra};
  return await prisma.studySession.findFirst({where:{userId:data.userId,workspaceId:data.workspaceId,subjectId:data.subjectId,
   activityKind:data.activityKind,activityMode:data.activityMode,status:data.status,startedAt:data.startedAt,effectiveMinutes:minutes}})??prisma.studySession.create({data});
 }
 await session(0,20,'STUDY','FREE_STUDY');await session(0,5,'STUDY','FREE_STUDY',{isEffective:false,isLowConversion:true});
 await session(0,60,'REVIEW','KNOWLEDGE_REVIEW');await session(0,90,'TEST','SIMULATION');await session(0,7,'REVIEW','RETEST');
 await session(0,8,'STUDY','KNOWLEDGE_REVIEW');await session(0,3,'STUDY','SIMULATION');
 await session(0,4,'STUDY','FREE_STUDY',{subjectId:archived.id});
 await session(0,200,'STUDY','FREE_STUDY',{status:'CANCELED'});
 await session(0,500,'STUDY','FREE_STUDY',{userId:otherActor,workspaceId:other.id,subjectId:otherSubject.id});
 await session(0,400,'STUDY','FREE_STUDY',{workspaceId:inactive.id,subjectId:inactiveSubject.id});
 await session(-1,16,'REVIEW','RETEST');await session(-1,2,'REVIEW','KNOWLEDGE_REVIEW',{isEffective:false,isLowConversion:true});
 await session(-2,42,'TEST','SIMULATION');await session(-3,10,'STUDY','FREE_STUDY');await session(-3,2,'STUDY','FREE_STUDY',{isEffective:false,isLowConversion:true});
 const boundary=new Date(start.getTime()-9*dayMs);
 await session(-10,3,'STUDY','FREE_STUDY',{startedAt:new Date(boundary.getTime()-1000),endedAt:new Date(boundary.getTime()+179000)});
 await session(-9,6,'STUDY','FREE_STUDY',{startedAt:boundary,endedAt:new Date(boundary.getTime()+360000)});
 const note=await prisma.note.create({data:{ownerUserId:actor,subjectId:subject.id,title:'复习指标对照',content:'仅合成统计fixture'}});
 const schedule=await prisma.reviewSchedule.create({data:{workspaceId:w.id,ownerUserId:actor,targetType:'NOTE',noteId:note.id,dueDate:new Date(start.getTime()+dayMs)}});
 await prisma.reviewEvent.create({data:{reviewScheduleId:schedule.id,idempotencyKey:randomUUID(),requestFingerprint:'fixture-mixed',expectedRevision:1,appliedRevision:2,
  result:'PASSED',durationSeconds:300,learningDate:start,nextDueDate:new Date(start.getTime()+dayMs),actorId:actor}});
 const f:Fixture={workspaceId:w.id,subjectId:subject.id,day:getStudyDayRange().key,cases:cases.map(({offset,...c})=>({...c,date:new Date(start.getTime()+offset*dayMs).toISOString()}))};
 writeFileSync(out+'/fixture.json',JSON.stringify(f,null,2));
 console.log({prepared:true,sessionCount:await prisma.studySession.count({where:{userId:actor}}),scope:'new labelled synthetic records only; no learning-journey claim'});
}

async function collect(phase:string){
 const f:Fixture=JSON.parse(readFileSync(out+'/fixture.json','utf8'));
 const results=[];
 for(const c of f.cases){
  const date=new Date(c.date),expected={totalMinutes:c.total,effectiveMinutes:c.effective,effectiveSessionCount:c.count,lowConversionCount:c.low};
  const facts=await getDailyReviewFacts(actor,date),today=await getActionCenterToday(actor,getStudyDayRange(date).key);
  const snapshot=await prisma.$transaction(tx=>refreshWorkspaceCheckInSnapshotForDate(actor,f.workspaceId,date,tx));
  const withSnapshot=await getActionCenterToday(actor,getStudyDayRange(date).key);
  const row={name:c.name,expected,facts:metrics(facts as unknown as Record<string,unknown>),today:metrics(today.learningLoop),snapshot:metrics(snapshot as unknown as Record<string,unknown>),withSnapshot:metrics(withSnapshot.learningLoop),hadSnapshot:!!today.checkIn,
    hourlyTotal:(withSnapshot.learningLoop.hourlyMinutes??[]).reduce((a,b)=>a+b,0),hourly:withSnapshot.learningLoop.hourlyMinutes,
    subjectMinutes:withSnapshot.subjectTimers.subjects.find(s=>s.subjectId===f.subjectId)?.todayEffectiveMinutes,
    reviews:facts.confirmedReviewCount,reviewSeconds:snapshot.reviewSeconds,minimum:snapshot.completedMinimumAction};
  results.push(row);
  if(phase==='after'){
   for(const key of ['facts','today','snapshot','withSnapshot'] as const)assert.deepEqual(row[key],expected,`${c.name}:${key}`);
   assert.equal(row.hourlyTotal,c.effective,`${c.name}:hourly total`);
   if(c.name==='mixed'){assert.equal(row.hourly?.[8],24);assert.equal(row.subjectMinutes,20);assert.equal(row.reviews,1);assert.equal(row.reviewSeconds,300);assert.equal(row.minimum,true);}
   if(c.name==='review-only'||c.name==='test-only')assert.equal(row.minimum,false);
  }
 }
 let saved=await prisma.dailyReview.findFirst({where:{ownerUserId:actor,workspaceId:f.workspaceId,reviewDate:new Date(f.cases[0].date)}});
 const input={...content,idempotencyKey:randomUUID()};
 if(!saved){const created=await createDailyReview(input,actor,new Date(f.cases[0].date));saved=await prisma.dailyReview.findUniqueOrThrow({where:{id:created.id}});}
 const frozenBefore={totalMinutes:saved.totalMinutes,effectiveMinutes:saved.effectiveMinutes};
 if(phase==='after'){
  const updated=await updateDailyReview(saved.id,{...input,expectedRevision:saved.revision},actor);assert.equal(updated.totalMinutes,29);assert.equal(updated.effectiveMinutes,24);
  const same=await updateDailyReview(saved.id,{...input,expectedRevision:saved.revision},actor);assert.deepEqual(same,updated);
  const savedToday=await saveTodayReview({...content,idempotencyKey:randomUUID()},actor);assert.equal(savedToday.totalMinutes,29);assert.equal(savedToday.effectiveMinutes,24);
  const created=await createDailyReview({...content,idempotencyKey:randomUUID()},actor,new Date(f.cases[2].date));assert.equal(created.totalMinutes,0);assert.equal(created.effectiveMinutes,0);
 }
 writeFileSync(out+'/'+phase+'-results.json',JSON.stringify({phase,cases:results,frozenBefore,savePathsVerified:phase==='after'},null,2));
 console.log({phase,cases:results.length,frozenBefore,results:results.map(r=>({name:r.name,expected:r.expected,facts:r.facts,today:r.today,withSnapshot:r.withSnapshot}))});
}

try{
 const u=new URL(process.env.DATABASE_URL!);assert.equal(u.hostname,'127.0.0.1');assert.equal(u.pathname,'/areaforge_test_v13journey_20261005_2006');
 assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0].name,u.pathname.slice(1));
 if(process.argv[2]==='seed')await seed();else await collect(process.argv[2]);
}finally{await prisma.$disconnect();}
