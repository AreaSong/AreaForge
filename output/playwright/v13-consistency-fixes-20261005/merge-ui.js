async page=>{
 const f=__FIXTURE__,base='http://127.0.0.1:43171',out='/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-consistency-fixes-20261005';
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'合并到“数学”',exact:true}).click();
 await page.getByRole('button',{name:'取消',exact:true}).last().click();
 await page.getByRole('button',{name:'合并到“数学”',exact:true}).click();
 let waiting=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));
 await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();let response=await waiting;
 const first={status:response.status(),body:await response.json()};
 const command=response.request().postDataJSON();
 const replay=await page.evaluate(async({path,command})=>{const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});return{status:r.status,body:await r.json()}},{path:new URL(response.url()).pathname,command});
 await page.getByRole('button',{name:'撤销合并',exact:true}).waitFor();
 await page.screenshot({path:out+'/merge-success.png',fullPage:true});
 const other=await page.context().newPage();await other.goto(base+'/roadmap/allocation/tasks/'+f.sourceIds.task);
 await other.getByRole('button',{name:'编辑',exact:true}).click();await other.getByLabel('标题',{exact:true}).fill('合并后保留的业务标题');
 waiting=other.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
 await other.getByRole('button',{name:'保存任务',exact:true}).click();const editStatus=(await waiting).status();await other.close();
 await page.reload();await page.getByRole('button',{name:'撤销合并',exact:true}).click();
 waiting=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/undo'));
 await page.getByRole('button',{name:'确认撤销合并',exact:true}).click();const undone=await waiting;
 const undo={status:undone.status(),body:await undone.json()};await page.getByText('已撤销',{exact:true}).first().waitFor();
 await page.screenshot({path:out+'/undo-success.png',fullPage:true});
 return {first,replay,editStatus,undo,body:await page.locator('main').first().innerText()};
}
