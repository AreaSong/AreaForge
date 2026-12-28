async page=>{
  const groupCreationAlreadyObserved=true;
  await page.reload();await page.getByText('管理分组（3）',{exact:true}).click();
  const move=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
  await page.getByRole('button',{name:'工具与表达上移',exact:true}).click();await move;
  await page.reload();await page.getByText('管理分组（3）',{exact:true}).click();
  await page.getByRole('button',{name:'编辑科学方法',exact:true}).click();
  await page.getByRole('textbox',{name:'分组名称',exact:true}).fill('科学方法 A 保留旧编辑');
  const other=await page.context().newPage();
  other.setDefaultTimeout(8000);
  await other.goto('http://127.0.0.1:43171/settings/exams');
  await other.getByText('管理分组（3）',{exact:true}).click();
  await other.getByRole('button',{name:'编辑科学方法',exact:true}).click();
  await other.getByRole('textbox',{name:'分组名称',exact:true}).fill('科学方法 B 最新编辑');
  const b=other.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
  await other.getByRole('button',{name:'保存分组名称',exact:true}).click();const bStatus=(await b).status();
  const a=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
  await page.getByRole('button',{name:'保存分组名称',exact:true}).click();const aStatus=(await a).status();
  const afterConflict=await page.locator('main').first().innerText();
  const inputAfterConflict=await page.getByRole('textbox',{name:'分组名称',exact:true}).inputValue();
  const retry=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
  await page.getByRole('button',{name:'保存分组名称',exact:true}).click();const retryStatus=(await retry).status();
  await page.reload();await page.getByText('管理分组（3）',{exact:true}).click();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-acceptance-20261005/group-conflict.png',fullPage:true});
  await other.close();
  return {groupCreationAlreadyObserved,bStatus,aStatus,retryStatus,inputAfterConflict,afterConflict,body:await page.locator('main').first().innerText()};
}
