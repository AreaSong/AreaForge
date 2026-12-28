async page=>{
  await page.getByRole('textbox',{name:'卡片标题',exact:true}).fill('刷新后待继续的第三张卡片');
  await page.reload();
  await page.getByRole('heading',{name:'今天先学什么？',exact:true}).waitFor();
  const afterReload=await page.locator('main').innerText();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-acceptance-20261005/evidence-reload-lost.png',fullPage:true});
  await page.goto('http://127.0.0.1:43171/today');
  await page.getByRole('heading',{level:1}).waitFor();
  const today=await page.locator('main').innerText();
  await page.goto('http://127.0.0.1:43171/roadmap/reviews/daily');
  await page.getByRole('heading',{level:1}).waitFor();
  return {afterReload,today,review:await page.locator('main').innerText()};
}
