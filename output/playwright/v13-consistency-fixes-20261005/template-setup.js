async page=>{
  await page.getByRole('heading',{name:'建立考试工作区',exact:true}).waitFor();
  await page.getByLabel('工作区名称',{exact:true}).fill('本轮模板分类验证');
  await page.getByLabel('目标考试日',{exact:true}).fill('2027-12-18');
  const writes=[];const fn=r=>{if(r.url().includes('/api/')&&r.method()==='POST')writes.push(new URL(r.url()).pathname)};page.on('request',fn);
  await page.getByRole('checkbox',{name:/计算机统考 408/}).check();
  await page.getByLabel('科目名称',{exact:true}).first().fill('可编辑算法结构');
  await page.getByLabel('分组名称',{exact:true}).first().fill('通用计算研究');
  await page.getByRole('checkbox',{name:/计算机统考 408/}).uncheck();
  const previewWrites=[...writes];page.off('request',fn);
  await page.getByRole('button',{name:'下一步：检查已有数据',exact:true}).click();
  const response=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/exam-workspaces'));
  await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).click();const created=await response;
  await page.waitForURL('**/today');await page.goto('http://127.0.0.1:43171/roadmap/stages');
  await page.getByRole('combobox',{name:'从阶段模板开始（可选）',exact:true}).selectOption({label:'系统强化期 · 56 天'});
  const seed=await page.getByLabel('阶段名称',{exact:true}).inputValue();
  await page.getByLabel('阶段名称',{exact:true}).fill('模板编辑后的当前阶段');
  await page.getByLabel('阶段目标',{exact:true}).fill('模板作为起点，按真实知识证据继续推进');
  return {previewWrites,createdStatus:created.status(),seed};
}
