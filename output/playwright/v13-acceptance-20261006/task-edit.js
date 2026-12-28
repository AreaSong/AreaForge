async page=>{
 await page.getByRole('combobox',{name:'类型',exact:true}).selectOption('practice');
 await page.getByRole('textbox',{name:'标题',exact:true}).fill('分类编辑后 practice');
 const response=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
 await page.getByRole('button',{name:'保存任务',exact:true}).click();const r=await response;const body=await r.json();
 await page.reload();await page.getByRole('heading',{name:'分类编辑后 practice',exact:true}).waitFor();
 await page.goto('http://127.0.0.1:43171/knowledge/resources?create=1');
 await page.getByRole('tab',{name:'HTTPS 外链',exact:true}).waitFor();
 return {status:r.status(),type:body.task?.type,snapshot:await page.getByRole('dialog').ariaSnapshot()};
}
