async(page)=>{
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-acceptance-20261005/exam-date-disagreement.png',fullPage:true});
  const dateInput=await page.getByRole('textbox',{name:'目标考试日',exact:true}).inputValue();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  await page.getByRole('textbox',{name:'新科目名称',exact:true}).fill('补充方法学');
  await page.getByRole('combobox',{name:'分组',exact:true}).selectOption({label:'科学方法'});
  const created=page.waitForResponse(r=>r.url().includes('/subjects')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'添加科目',exact:true}).click();
  const createStatus=(await created).status();
  await page.getByRole('button',{name:'补充方法学上移',exact:true}).waitFor();
  const moved=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
  await page.getByRole('button',{name:'补充方法学上移',exact:true}).click(); await moved;
  await page.getByRole('button',{name:'编辑补充方法学',exact:true}).click();
  return {dateInput,overflow,createStatus,body:await page.locator('main').first().innerText()};
}
