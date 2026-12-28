async page=>{
  const stageResponse=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/stage-plans'));
  await page.getByRole('button',{name:'创建阶段计划',exact:true}).click();const stageStatus=(await stageResponse).status();
  const records=[];
  for(const type of ['study','review','practice','mistake','simulation_exam']){
    await page.goto('http://127.0.0.1:43171/roadmap/allocation?createMinimum=1');
    await page.getByRole('textbox',{name:'标题',exact:true}).fill('分类实际创建 '+type);
    await page.getByRole('combobox',{name:'科目',exact:true}).selectOption({label:'可编辑算法结构'});
    await page.getByRole('combobox',{name:'任务类型',exact:true}).selectOption(type);
    await page.getByRole('checkbox',{name:'模板编辑后的当前阶段',exact:true}).check();
    const created=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/tasks'));
    await page.getByRole('button',{name:'新建任务',exact:true}).click();const response=await created;const body=await response.json();
    await page.waitForURL('**/roadmap/allocation/tasks/**');
    await page.getByRole('heading',{name:'分类实际创建 '+type,exact:true}).waitFor();
    records.push({type,status:response.status(),returnedType:body.task?.type,id:body.task?.id,stage:await page.getByText('模板编辑后的当前阶段',{exact:true}).count()});
  }
  await page.getByRole('button',{name:'编辑',exact:true}).click();
  return {stageStatus,records,body:await page.locator('body').innerText()};
}
