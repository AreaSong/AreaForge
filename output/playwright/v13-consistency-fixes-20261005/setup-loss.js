async (page) => {
  let committedStatus=null;
  await page.route('**/api/exam-workspaces',async route=>{
    if(route.request().method()!=='POST') return route.continue();
    const response=await route.fetch(); committedStatus=response.status();
    await route.abort('failed');
  },{times:1});
  await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).click();
  await page.getByText(/未能确认保存结果/).waitFor();
  const failure=await page.locator('main').first().innerText();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-consistency-fixes-20261005/setup-response-loss.png',fullPage:true});
  await page.unroute('**/api/exam-workspaces');
  const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/exam-workspaces')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).click();
  const response=await responsePromise;
  await page.waitForURL('**/today');
  await page.reload();
  return {committedStatus,retryStatus:response.status(),failure,url:page.url(),body:await page.locator('main').first().innerText()};
}
