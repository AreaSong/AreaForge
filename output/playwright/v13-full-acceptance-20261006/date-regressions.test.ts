import assert from 'node:assert/strict';
import test from 'node:test';
import type { KnowledgeRetestListItemDto } from '../../../apps/web/lib/contracts/knowledge-retest';
import type { StagePlanDto } from '../../../apps/web/lib/contracts/stage';
import {computeGanttTimeBounds,computeStageGanttSpan} from '../../../apps/web/components/roadmap/roadmap-gantt-utils';
import {buildPendingTestQueue} from '../../../apps/web/components/test/test-support';
import {daysUntil} from '../../../apps/web/lib/study/date';
console.log(JSON.stringify({TZ:process.env.TZ,actualTimeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,evidenceClass:'product functions with typed synthetic DTOs; no database/browser'}));
const now=new Date('2026-10-06T06:00:00Z');
function retest(scheduledAt:string):KnowledgeRetestListItemDto{return{id:'synthetic',revision:1,title:'日期边界合成复测',method:'BLIND_PROVE',status:'DRAFT',result:null,scheduledAt,testedAt:null,nextDueAt:null,summary:null,pointCount:1,pointTitles:['日期边界'],timerSessionId:null};}
test('阶段日期标签应保留用户选择的上海自然日',()=>{const s:StagePlanDto={id:'synthetic',revision:1,name:'日期边界阶段',goal:'验证日期标签',mode:'maintain',startDate:'2026-10-05T16:00:00.000Z',endDate:'2026-11-04T16:00:00.000Z',status:'active',createdAt:now.toISOString(),updatedAt:now.toISOString()};const b=computeGanttTimeBounds([s],[],now);assert.equal(computeStageGanttSpan(s,b,now).startDateFormatted,'10/06');});
test('上海今日零点复测应为今日到期',()=>{assert.equal(buildPendingTestQueue([retest('2026-10-05T16:00:00Z')],[],now)[0].dueStatus,'due_today');});
test('上海次日零点复测应为未来到期',()=>{assert.equal(buildPendingTestQueue([retest('2026-10-06T16:00:00Z')],[],now)[0].dueStatus,'upcoming');});
test('当天09时考试的剩余自然日应为0',()=>{assert.equal(daysUntil(new Date('2026-10-06T01:00:00Z'),now),0);});
