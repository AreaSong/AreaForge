async(page)=>{
  const longName='补充方法学：从观察、假设、实验设计到反例分析的自定义长名称';
  await page.getByRole('textbox',{name:'名称',exact:true}).last().fill(longName);
  await page.getByRole('combobox',{name:'分组',exact:true}).first().selectOption({label:'语言研究'});
  const save=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
  await page.getByRole('button',{name:'保存',exact:true}).click(); const saveStatus=(await save).status();
  await page.reload();
  await page.getByRole('button',{name:'归档'+longName,exact:true}).waitFor();
  const persisted=await page.getByText(longName,{exact:true}).count();
  await page.getByRole('button',{name:'归档'+longName,exact:true}).click();
  return {saveStatus,persisted,body:await page.locator('body').innerText(),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)};
}
