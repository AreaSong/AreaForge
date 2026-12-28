import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {prisma} from '../../../packages/db/src/index';
import {getTodayDashboard} from '../../../apps/web/lib/study/dashboard-query-service';
import {getAnalyticsSummary} from '../../../apps/web/lib/study/analytics-service';
const actor='v13-2006-empty';
try{
 assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0].name,'areaforge_test_v13journey_20261005_2006');
 const dashboard=await getTodayDashboard(actor),analytics=await getAnalyticsSummary(new Date(),actor);
 assert.equal(dashboard.metrics.todayMinutes,29);assert.equal(dashboard.metrics.effectiveMinutes,24);
 assert.equal(dashboard.checkIn.completedMinimumAction,true);assert.ok(dashboard.checkIn.reason.includes('已通过复习完成最低行动'));
 assert.equal(analytics.totals.todayMinutes,29);assert.equal(analytics.totals.todayEffectiveMinutes,24);
 const result={dashboard:dashboard.metrics,checkIn:dashboard.checkIn,analytics:{total:analytics.totals.todayMinutes,effective:analytics.totals.todayEffectiveMinutes}};
 writeFileSync('output/playwright/v13-mixed-activity-20261006/post-check.json',JSON.stringify(result,null,2));console.log(result);
}finally{await prisma.$disconnect();}
