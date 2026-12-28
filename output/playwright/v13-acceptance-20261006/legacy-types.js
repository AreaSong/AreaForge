async page=>{
  const results=[];
  await page.goto('http://127.0.0.1:43171/roadmap/allocation/tasks/cmuw4j1mw0000l4rt7jvgkq6s');
  await page.getByRole('button',{name:'编辑',exact:true}).click();
  await page.getByRole('textbox',{name:'标题',exact:true}).fill('历史 focus 保持兼容');
  const saved=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
  await page.getByRole('button',{name:'保存任务',exact:true}).click();const r=await saved;results.push({case:'legacy-focus-edit',status:r.status(),type:(await r.json()).task?.type});
  await page.getByRole('heading',{name:'历史 focus 保持兼容',exact:true}).waitFor();
  await page.goto('http://127.0.0.1:43171/roadmap/allocation/tasks/cmuw4j1p20001l4rtcs82vp4p');
  await page.getByRole('button',{name:'编辑',exact:true}).click();
  await page.getByRole('textbox',{name:'标题',exact:true}).fill('未知类型更正前保留输入');
  await page.getByRole('button',{name:'保存任务',exact:true}).click();
  await page.getByText('当前任务类型已不受支持，请重新选择类型后保存；其他输入仍保留。',{exact:true}).waitFor();
  const retained=await page.getByRole('textbox',{name:'标题',exact:true}).inputValue();
  await page.getByRole('combobox',{name:'类型',exact:true}).selectOption('study');
  const corrected=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
  await page.getByRole('button',{name:'保存任务',exact:true}).click();const c=await corrected;results.push({case:'unknown-reselect',status:c.status(),retained,type:(await c.json()).task?.type});
  const negative=await page.evaluate(async()=>{
    const results=[];
    for(const type of ['focus','unknown']){const r=await fetch('/api/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idempotencyKey:crypto.randomUUID(),subjectId:'cmuw3isda001y01lutogjysjj',title:'非法类型不应创建',type,estimatedMinutes:10})});results.push({case:'create-'+type,status:r.status,body:await r.json()});}
    const r=await fetch('/api/study-resources/links',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idempotencyKey:crypto.randomUUID(),subjectId:'cmuw3isda001y01lutogjysjj',title:'非法分类不应创建',category:'UNKNOWN',url:'https://example.test/invalid'})});results.push({case:'unknown-resource-category',status:r.status,body:await r.json()});return results;
  });
  return {results,negative};
}
