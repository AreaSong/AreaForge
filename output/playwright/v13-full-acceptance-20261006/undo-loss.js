async page=>{
  const other=await page.context().newPage();other.setDefaultTimeout(8000);
  await other.goto('http://127.0.0.1:43171/roadmap/allocation/tasks/cmuwb283c000kq7rtfjb2s2he');
  await other.getByRole('button',{name:'编辑',exact:true}).click();
  await other.getByRole('textbox',{name:'标题',exact:true}).fill('合并后保留的业务标题');
  const edited=other.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/tasks/'));
  await other.getByRole('button',{name:'保存任务',exact:true}).click();const editStatus=(await edited).status();
  await other.getByRole("button",{name:"编辑",exact:true}).waitFor();await other.close();await page.reload();
  await page.getByRole('button',{name:'撤销合并',exact:true}).click();
  let committed;
  await page.route('**/undo',async route=>{const r=await route.fetch();committed={status:r.status(),body:await r.json()};await route.abort('failed');},{times:1});
  await page.getByRole('button',{name:'确认撤销合并',exact:true}).click();
  await page.getByText(/未写入任何部分结果/).waitFor();await page.unroute('**/undo');
  return {editStatus,committed,message:await page.getByText(/未写入任何部分结果/).innerText()};
}
