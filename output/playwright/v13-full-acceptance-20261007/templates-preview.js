async page=>{
 await page.setViewportSize({width:390,height:844});
 await page.getByLabel('工作区名称',{exact:true}).fill('模板和分类验收');
 const cs=page.getByRole('checkbox',{name:/计算机统考 408/});await cs.check();
 const copied=await page.getByLabel('科目名称',{exact:true}).evaluateAll(n=>n.map(x=>x.value));
 await page.getByLabel('科目名称',{exact:true}).first().fill('可编辑算法结构');
 await page.getByLabel('分组名称',{exact:true}).first().fill('通用计算研究');
 await cs.uncheck();const afterCancel=await page.getByLabel('科目名称',{exact:true}).evaluateAll(n=>n.map(x=>x.value));
 await page.getByRole('checkbox',{name:/考研公共课/}).check();await page.getByRole('checkbox',{name:/考研公共课/}).uncheck();
 const afterSwitch=await page.getByLabel('科目名称',{exact:true}).evaluateAll(n=>n.map(x=>x.value));
 await page.reload();await page.getByLabel('科目名称',{exact:true}).first().waitFor();
 return {copied,afterCancel,afterSwitch,restored:await page.getByLabel('科目名称',{exact:true}).evaluateAll(n=>n.map(x=>x.value)),text:await page.locator('main').first().innerText()};
}
