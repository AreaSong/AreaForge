async page=>{
 await page.getByRole('textbox',{name:'工作区名称',exact:true}).fill('旧数据接管验收');
 const selectedTemplates=await page.getByRole('checkbox').evaluateAll(n=>n.filter(x=>x.checked).length);
 const customGroups=await page.getByRole('textbox',{name:'分组名称',exact:true}).count();
 await page.getByRole('button',{name:'下一步：检查已有数据',exact:true}).click();
 const preview=await page.locator('main').first().innerText();
 return {selectedTemplates,customGroups,preview,snapshot:await page.locator('main').first().ariaSnapshot()};
}
