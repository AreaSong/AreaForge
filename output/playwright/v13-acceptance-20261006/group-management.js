async page=>{
 let requests=0;const count=r=>{if(r.method()==='POST'&&r.url().endsWith('/subject-groups'))requests++;};page.on('request',count);
 await page.getByRole('textbox',{name:'新分组名称',exact:true}).fill('方法库');
 const add=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-groups'));
 await page.getByRole('button',{name:'添加分组',exact:true}).dblclick({delay:50});const ar=await add;const added=await ar.json();
 await page.reload();await page.getByText(/^管理分组/).click();
 await page.getByRole('button',{name:'编辑方法库',exact:true}).click();
 await page.getByRole('textbox',{name:'分组名称',exact:true}).fill('方法研究库');
 const save=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'保存分组名称',exact:true}).click();const sr=await save;const saved=await sr.json();
 await page.reload();await page.getByText(/^管理分组/).click();
 const move=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'方法研究库上移',exact:true}).click();const mr=await move;
 await page.reload();await page.getByText(/^管理分组/).click();
 await page.getByRole('button',{name:'归档语言研究',exact:true}).click();
 const preview=await page.getByRole('dialog').innerText();
 const archive=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'确认归档',exact:true}).click();const acr=await archive;const archiveBody=await acr.json();
 await page.reload();await page.getByText(/^管理分组/).click();
 const restore=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'恢复语言研究',exact:true}).click();const rr=await restore;const restoreBody=await rr.json();
 page.off('request',count);
 return {createRequests:requests,createStatus:ar.status(),added,editStatus:sr.status(),saved,moveStatus:mr.status(),preview,archiveStatus:acr.status(),archiveBody,restoreStatus:rr.status(),restoreBody};
}
