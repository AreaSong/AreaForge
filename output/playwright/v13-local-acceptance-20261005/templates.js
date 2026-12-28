async page=>{
  await page.getByRole('heading',{name:'建立考试工作区'}).waitFor();
  await page.setViewportSize({width:1440,height:900});
  await page.getByRole('textbox',{name:'工作区名称',exact:true}).fill('模板和分类验收');
  const cs=page.getByRole('checkbox',{name:/计算机统考 408/});
  await cs.check();
  const copied=await page.getByRole('textbox',{name:'科目名称',exact:true}).evaluateAll(nodes=>nodes.map(n=>n.value));
  await page.getByRole('textbox',{name:'科目名称',exact:true}).first().fill('长'.repeat(121));
  await page.getByRole('button',{name:'下一步：检查已有数据'}).click();
  const invalid=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/exam-workspaces'));
  await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).click();const response=await invalid;
  await page.getByText('INVALID_REQUEST',{exact:true}).waitFor();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-acceptance-20261005/setup-invalid-request.png',fullPage:true});
  await page.getByRole('button',{name:'返回修改',exact:true}).click();
  const retainedLength=(await page.getByRole('textbox',{name:'科目名称',exact:true}).first().inputValue()).length;
  await page.getByRole('textbox',{name:'科目名称',exact:true}).first().fill('可编辑算法结构');
  await page.getByRole('textbox',{name:'分组名称',exact:true}).first().fill('通用计算研究');
  await cs.uncheck();
  const retainedOnCancel=await page.getByRole('textbox',{name:'科目名称',exact:true}).count();
  await page.getByRole('checkbox',{name:/考研公共课/}).check();
  await page.getByRole('checkbox',{name:/考研公共课/}).uncheck();
  const afterSwitch=await page.getByRole('textbox',{name:'科目名称',exact:true}).count();
  return {copied,invalidStatus:response.status(),retainedLength,retainedOnCancel,afterSwitch,body:await page.locator('main').first().innerText()};
}
