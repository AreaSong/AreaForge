async page=>{
  const responsePromise=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));
  await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();
  const response=await responsePromise;const body=await response.json();
  const command=response.request().postDataJSON();
  const replay=await page.evaluate(async({url,body})=>{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return{status:r.status,body:await r.json()};},{url:new URL(response.url()).pathname,body:command});
  await page.getByRole('button',{name:'撤销合并',exact:true}).waitFor();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-acceptance-20261005/merge-success.png',fullPage:true});
  return {status:response.status(),body,replay,ui:await page.locator('main').first().innerText()};
}
