async page=>{
 const f=__FIXTURE__,base='http://127.0.0.1:43171';
 await page.goto(base+'/roadmap/allocation/tasks/'+f.sourceIds.task);
 await page.getByRole('button',{name:'编辑',exact:true}).click();
 await page.getByLabel('标题',{exact:true}).fill('合并后保留的业务标题');
 let waiting=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
 await page.getByRole('button',{name:'保存任务',exact:true}).click();const editStatus=(await waiting).status();
 await page.goto(base+'/settings/exams');await page.getByRole('button',{name:'撤销合并',exact:true}).click();
 waiting=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/undo'));
 await page.getByRole('button',{name:'确认撤销合并',exact:true}).click();const undo=await waiting;
 const undoBody=await undo.json();await page.getByText('已撤销',{exact:true}).first().waitFor();
 await page.goto(base+'/roadmap/allocation/tasks/'+f.sourceIds.task);await page.getByRole('heading',{name:'合并后保留的业务标题',exact:true}).waitFor();
 return {editStatus,undoStatus:undo.status(),undoBody,titlePreserved:true};
}
