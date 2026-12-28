async page=>{
 const base='http://127.0.0.1:43171',out='/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-mixed-activity-20261006';
 const assert=(ok,message)=>{if(!ok)throw Error(message)};
 const checks=[];
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});await page.goto(base+'/today');
  await page.getByRole('heading',{name:'今日',exact:true}).waitFor();
  const today=await page.locator('#main-content').innerText();
  assert(/有效学习\s*24\s*分/.test(today),'today effective minutes');assert(/实际投入\s*29\s*分/.test(today),'today study total');
  await page.getByText('今日学习闭环',{exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:out+`/today-${width}.png`});
  await page.goto(base+'/roadmap/reviews/daily');
  const facts=page.getByLabel('今日客观学习事实',{exact:true});await facts.waitFor();
  const text=await facts.innerText();assert(/24 分钟/.test(text),'daily review effective minutes');assert(/2 段有效专注/.test(text),'daily review session count');
  assert(/已确认复习 1 次/.test(text),'review count remains independent');assert(/学习证据\s*1 项/.test(text),'non-study evidence preserved');
  await facts.screenshot({path:out+`/daily-facts-${width}.png`});
  const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  assert(size.scroll<=size.client,'page overflow');checks.push({width,todayMinutes:29,effectiveMinutes:24,effectiveSessions:2,reviewCount:1,evidenceCount:1,size});
 }
 await page.getByLabel('今天实际推进了什么',{exact:true}).fill('已核对混合活动：学习总时长29分钟，有效学习24分钟。');
 const waiting=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/daily-reviews/'));
 await page.getByRole('button',{name:'更新复盘与明日行动',exact:true}).click();const response=await waiting;const body=await response.json();
 assert(response.status()===200,'review update');assert(body.review.totalMinutes===29&&body.review.effectiveMinutes===24,'saved review metrics');
 await page.getByText('复盘与明日最低行动已保存。',{exact:true}).waitFor({state:'attached'});
 await page.reload();await page.getByLabel('今日客观学习事实',{exact:true}).waitFor();
 const summary=await page.getByLabel('今天实际推进了什么',{exact:true}).inputValue();assert(summary.includes('29分钟'),'review persisted');
 const api=await page.evaluate(async()=>{
  const r=await fetch('/api/dashboard/today');const b=await r.json();
  return {status:r.status,metrics:b.dashboard?.metrics,checkIn:b.dashboard?.checkIn};
 });
 assert(api.status===200&&api.metrics.todayMinutes===29&&api.metrics.effectiveMinutes===24,'dashboard API metrics');
 assert(api.checkIn.completedMinimumAction&&api.checkIn.reason.includes('已通过复习完成最低行动'),'dashboard review contribution explanation');
 return {checks,saveStatus:response.status(),savedMetrics:{totalMinutes:body.review.totalMinutes,effectiveMinutes:body.review.effectiveMinutes},persisted:true,api};
}
