async page=>{
  const results=[];
  await page.goto('http://127.0.0.1:43171/roadmap/allocation/tasks/cmuvccxmj0000vmrta73ryl1n');
  await page.getByRole('button',{name:'编辑',exact:true}).click();
  await page.getByRole('textbox',{name:'标题',exact:true}).fill('历史 focus 保持兼容');
  const saved=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
  await page.getByRole('button',{name:'保存任务',exact:true}).click();const r=await saved;results.push({case:'legacy-focus-edit',status:r.status(),type:(await r.json()).task?.type});
  await page.getByRole('heading',{name:'历史 focus 保持兼容',exact:true}).waitFor();
  await page.goto('http://127.0.0.1:43171/roadmap/allocation/tasks/cmuvccxnf0001vmrtziiu2yvw');
  await page.getByRole('button',{name:'编辑',exact:true}).click();
  await page.getByRole('textbox',{name:'标题',exact:true}).fill('未知类型更正前保留输入');
  await page.getByRole('button',{name:'保存任务',exact:true}).click();
  await page.getByText('当前任务类型已不受支持，请重新选择类型后保存；其他输入仍保留。',{exact:true}).waitFor();
  const retained=await page.getByRole('textbox',{name:'标题',exact:true}).inputValue();
  await page.getByRole('combobox',{name:'类型',exact:true}).selectOption('study');
  const corrected=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
  await page.getByRole('button',{name:'保存任务',exact:true}).click();const c=await corrected;results.push({case:'unknown-reselect',status:c.status(),retained,type:(await c.json()).task?.type});
  return {results};
}