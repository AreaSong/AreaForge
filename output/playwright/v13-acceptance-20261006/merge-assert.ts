import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {prisma} from '../../../packages/db/src/index';
import {assertCompleteGraphSubject,type CompleteSubjectMergeFixture} from '../../../scripts/quality/v13-subject-merge-runtime-fixture';
const out='output/playwright/v13-acceptance-20261006';
const f=JSON.parse(readFileSync(out+'/merge-fixture.json','utf8')) as CompleteSubjectMergeFixture;
const phase=process.argv[2];
try {
 assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0]!.name,'areaforge_test_v13journey_20261006_acceptance');
 await assertCompleteGraphSubject(f,phase==='merged'?f.targetSubjectId:f.sourceSubjectId,phase!=='merged');
 const source=await prisma.subject.findUniqueOrThrow({where:{id:f.sourceSubjectId}});
 assert.equal(Boolean(source.archivedAt),phase==='merged');
 const task=await prisma.studyTask.findUniqueOrThrow({where:{id:f.sourceIds.task}});
 if(phase==='undone')assert.equal(task.title,'合并后保留的业务标题');
 const result={phase,pass:true,all13ReferenceCategoriesVerified:true,knowledgeDedupVerified:true,sourceArchived:Boolean(source.archivedAt),taskId:task.id,titleKept:phase==='undone'?task.title:undefined};
 writeFileSync(out+'/merge-'+phase+'-assert.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
} finally {await prisma.$disconnect();}
