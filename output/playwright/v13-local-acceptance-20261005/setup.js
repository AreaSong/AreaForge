async (page) => {
  await page.setViewportSize({width:1440,height:900});
  const next = page.getByRole('button',{name:'下一步：检查已有数据'});
  const emptyDisabled = await next.isDisabled();
  await page.getByLabel('工作区名称',{exact:true}).fill('本次自定义学习验收');
  await page.getByLabel('目标考试日',{exact:true}).fill('2027-12-18');
  await page.getByRole('button',{name:'添加分组',exact:true}).click();
  await page.getByRole('button',{name:'添加分组',exact:true}).click();
  await page.getByLabel('分组名称',{exact:true}).nth(0).fill('语言研究');
  await page.getByLabel('分组名称',{exact:true}).nth(1).fill('科学方法');
  for(let i=0;i<3;i++) await page.getByRole('button',{name:'添加科目',exact:true}).click();
  return {emptyDisabled,body:await page.locator('main').first().innerText()};
}
