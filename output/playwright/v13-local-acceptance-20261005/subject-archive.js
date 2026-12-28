async page=>{
  const status=[];
  const longName='补充方法学：从观察、假设、实验设计到反例分析的自定义长名称';
  await page.getByRole('button',{name:'恢复',exact:true}).waitFor();
  const restore=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
  await page.getByRole('button',{name:'恢复',exact:true}).click();status.push((await restore).status());
  await page.reload();
  await page.getByRole('button',{name:'归档科学推理',exact:true}).click();
  const blocked=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
  await page.getByRole('button',{name:'确认归档',exact:true}).click();
  const response=await blocked;const rejection=await response.json();
  return {archiveRestoreStatuses:status,activeSessionArchiveStatus:response.status(),rejection,body:await page.locator('body').innerText()};
}
