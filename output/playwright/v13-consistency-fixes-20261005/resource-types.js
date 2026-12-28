async page=>{
  const records=[];
  const categories=['TEXTBOOK','COURSE','EXERCISE','PAST_PAPER','SOLUTION','SUMMARY','IMAGE','OTHER'];
  for(const category of categories){
    if(category!=='TEXTBOOK') await page.goto('http://127.0.0.1:43171/knowledge/resources?create=1');
    await page.getByRole('tab',{name:'HTTPS 外链',exact:true}).click();
    await page.getByRole('combobox',{name:'资料类型',exact:true}).selectOption(category);
    await page.getByRole('textbox',{name:'标题',exact:true}).fill('资料分类 '+category);
    await page.getByRole('textbox',{name:'HTTPS 地址',exact:true}).fill('https://example.test/v13/'+category.toLowerCase());
    const created=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/study-resources/links'));
    await page.getByRole('button',{name:'创建外链资料',exact:true}).click();const response=await created;const body=await response.json();
    records.push({category,status:response.status(),response:body});
    await page.getByRole('dialog').waitFor({state:'hidden'});
  }
  await page.reload();await page.getByRole('heading',{name:'资料',exact:true}).waitFor();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-consistency-fixes-20261005/resource-categories.png',fullPage:true});
  return {records,body:await page.locator('main').first().innerText()};
}
