async (page) => {
  const names=['语言学基础','科学推理','写作实践'];
  for(let i=0;i<3;i++) await page.getByLabel('科目名称',{exact:true}).nth(i).fill(names[i]);
  await page.getByRole('combobox',{name:'所属分组',exact:true}).nth(0).selectOption({label:'语言研究'});
  await page.getByRole('combobox',{name:'所属分组',exact:true}).nth(1).selectOption({label:'科学方法'});
  await page.getByRole('combobox',{name:'所属分组',exact:true}).nth(2).selectOption({label:'科学方法'});
  await page.getByLabel('科目名称',{exact:true}).nth(2).fill(names[0]);
  const duplicateDisabled=await page.getByRole('button',{name:'下一步：检查已有数据'}).isDisabled();
  await page.getByLabel('科目名称',{exact:true}).nth(2).fill('论证写作');
  await page.getByRole('combobox',{name:'所属分组',exact:true}).nth(2).selectOption({label:'语言研究'});
  await page.reload();
  await page.getByLabel('科目名称',{exact:true}).nth(2).waitFor();
  const restored=await page.getByLabel('科目名称',{exact:true}).evaluateAll(nodes=>nodes.map(n=>n.value));
  const templatesChecked=await page.getByRole('checkbox').evaluateAll(nodes=>nodes.filter(n=>n.checked).length);
  await page.getByRole('button',{name:'下一步：检查已有数据'}).click();
  return {duplicateDisabled,restored,templatesChecked,body:await page.locator('main').first().innerText()};
}
