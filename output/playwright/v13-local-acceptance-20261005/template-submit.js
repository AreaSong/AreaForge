async page=>{
  await page.getByRole('button',{name:'下一步：检查已有数据'}).click();
  const create=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/exam-workspaces'));
  await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).click();const createStatus=(await create).status();
  await page.waitForURL('**/today');
  await page.goto('http://127.0.0.1:43171/roadmap/stages');
  await page.getByRole('combobox',{name:'从阶段模板开始（可选）',exact:true}).selectOption({label:'系统强化期 · 56 天'});
  const seed={name:await page.getByRole('textbox',{name:'阶段名称',exact:true}).inputValue(),goal:await page.getByRole('textbox',{name:'阶段目标',exact:true}).inputValue()};
  await page.getByRole('textbox',{name:'阶段名称',exact:true}).fill('模板编辑后的当前阶段');
  await page.getByRole('textbox',{name:'阶段目标',exact:true}).fill('模板仅起点，以个体知识证据完成本轮练习');
  return {createStatus,seed,body:await page.locator('main').innerText()};
}
