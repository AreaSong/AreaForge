async page=>{
 await page.goto('http://127.0.0.1:43171/roadmap/reviews/daily');const summary=page.getByRole('textbox',{name:'今天实际推进了什么',exact:true});await summary.waitFor();
 await summary.fill('已经提交的复盘判断 A');await page.getByRole('textbox',{name:'明天应该继续做什么',exact:true}).fill('继续用反例检查结论');await page.getByRole('textbox',{name:'即使状态不好，明天也必须完成的一个动作',exact:true}).fill('核对一个新案例');
 let release,captured;const held=new Promise(r=>release=r),ready=new Promise(r=>captured=r);let server;
 await page.route('**/api/daily-reviews**',async route=>{if(!['POST','PATCH'].includes(route.request().method()))return route.continue();const r=await route.fetch();server={status:r.status(),body:await r.json()};captured();await held;await route.fulfill({response:r});},{times:1});
 const save=page.getByRole('button',{name:/^完成复盘$|^更新复盘与明日行动$/});await save.click();await ready;
 const enabled=await summary.isEnabled();await summary.fill('已经提交的复盘判断 A；保存期间新增的判断 B 必须保留');const during=await summary.inputValue();await page.screenshot({path:'output/playwright/v13-full-acceptance-20261007/review-race-during.png',fullPage:true});release();
 await page.getByRole('button',{name:'更新复盘与明日行动',exact:true}).waitFor();await page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).some(b=>b.textContent?.includes('保存中')));
 await page.getByText('已经提交的复盘判断 A',{exact:true}).first().waitFor();const after=await summary.inputValue();await page.screenshot({path:'output/playwright/v13-full-acceptance-20261007/review-race-after.png',fullPage:true});await page.unroute('**/api/daily-reviews**');
 await page.reload();await summary.waitFor();const afterReload=await summary.inputValue();return {enabledDuringSave:enabled,submitted:'已经提交的复盘判断 A',during,after,afterReload,serverStatus:server.status,serverSummary:server.body.review?.summary,newInputLost:!after.includes('判断 B')};
}
