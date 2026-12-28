async page=>{
  const other=await page.context().newPage();other.setDefaultTimeout(8000);
  await other.goto('http://127.0.0.1:43171/roadmap/allocation/tasks/cmuw4h3tw000kjort32963z3u');
  await other.getByRole('button',{name:'编辑',exact:true}).click();
  await other.getByRole('textbox',{name:'标题',exact:true}).fill('合并后保留的业务标题');
  const edited=other.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
  await other.getByRole('button',{name:'保存任务',exact:true}).click();const editStatus=(await edited).status();
  await other.getByRole("button",{name:"编辑",exact:true}).waitFor();await other.close();await page.reload();
  await page.getByRole('button',{name:'撤销合并',exact:true}).click();
  const responsePromise=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/undo'));
  await page.getByRole('button',{name:'确认撤销合并',exact:true}).click();const response=await responsePromise;
  const body=await response.json();
  await page.getByText('已撤销',{exact:true}).first().waitFor();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-acceptance-20261006/undo-success.png',fullPage:true});
  return {editStatus,undoStatus:response.status(),body,ui:await page.locator('main').first().innerText()};
}
