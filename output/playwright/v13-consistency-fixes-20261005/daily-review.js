async page=>{
  await page.getByRole('button',{name:'完成证据接力',exact:true}).click();
  await page.goto('http://127.0.0.1:43171/roadmap/reviews/daily');
  await page.getByRole('textbox',{name:'今天实际推进了什么',exact:true}).fill('完成科学推理专注，并留下观察和反驳预测两张知识卡片。');
  await page.getByRole('textbox',{name:'哪里偏离了计划',exact:true}).fill('环境中断后补充了一段专注以继续证据接力。');
  await page.getByRole('textbox',{name:'明天应该继续做什么',exact:true}).fill('先用反例检验推断，再推进新材料。');
  await page.getByRole('textbox',{name:'即使状态不好，明天也必须完成的一个动作',exact:true}).fill('用一个新案例检验观察与推断的区别。');
  let committedStatus=null;
  await page.route('**/api/daily-reviews',async route=>{if(route.request().method()!=='POST')return route.continue();const r=await route.fetch();committedStatus=r.status();await route.abort('failed');},{times:1});
  await page.getByRole('button',{name:'完成复盘',exact:true}).click();
  await page.getByRole('button',{name:'完成复盘',exact:true}).waitFor();
  await page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).some(b=>b.textContent?.includes('保存中')));
  const retained=await page.getByRole('textbox',{name:'今天实际推进了什么',exact:true}).inputValue();
  const failure=await page.locator('main').first().innerText();
  await page.unroute('**/api/daily-reviews');
  const retry=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/daily-reviews'));
  await page.getByRole('button',{name:'完成复盘',exact:true}).click();const response=await retry;
  await page.goto('http://127.0.0.1:43171/today');await page.getByRole('heading',{name:'今日',exact:true}).waitFor();
  await page.reload();await page.getByRole('heading',{name:'今日',exact:true}).waitFor();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-consistency-fixes-20261005/today-journey.png',fullPage:true});
  return {committedStatus,retryStatus:response.status(),retained,failure,today:await page.locator('main').first().innerText()};
}
