async page => {
  const results=[];
  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:950});
    await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByText(/^管理分组/).click();
    const name='恢复回归分组'+width+'-'+Date.now(),newName=name+'已核对';
    await page.getByPlaceholder('新分组名称',{exact:true}).fill(name);
    await page.getByRole('button',{name:'添加分组',exact:true}).click();
    await page.getByRole('button',{name:'编辑'+name,exact:true}).click();
    const input=page.getByRole('textbox',{name:'分组名称',exact:true});await input.fill(newName);
    const other=await page.context().newPage();
    try {
      await other.goto('http://127.0.0.1:43171/settings/exams');await other.getByText(/^管理分组/).click();
      await other.getByRole('button',{name:'归档'+name,exact:true}).click();
      const archiveResponse=other.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
      await other.getByRole('button',{name:'确认归档',exact:true}).click();
      if(!(await archiveResponse).ok())throw Error('Archive failed');
      const stale=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
      await page.getByRole('button',{name:'保存分组名称',exact:true}).click();
      if((await stale).status()!==409)throw Error('Expected stale revision rejection');
      const restore=page.getByRole('button',{name:'恢复分组并保留输入',exact:true});await restore.waitFor();
      if(await input.inputValue()!==newName)throw Error('Conflict lost group draft');
      await page.route('**/subject-groups/**',route=>route.abort('failed'),{times:1});
      await restore.click();await page.getByText(/尚未确认|无法确认|未能确认|结果未知/).first().waitFor();
      if(await input.inputValue()!==newName)throw Error('Failed restore lost input');
      await page.unroute('**/subject-groups/**');
      await restore.click();await page.getByRole('button',{name:'已核对，保留分组输入继续编辑',exact:true}).waitFor();
      if(await input.inputValue()!==newName||await page.getByRole('button',{name:'保存分组名称',exact:true}).isEnabled())throw Error('Restore must retain input and require revision acknowledgement');
      await page.getByRole('button',{name:'已核对，保留分组输入继续编辑',exact:true}).click();
      await page.getByRole('button',{name:'保存分组名称',exact:true}).click();
      await page.getByRole('button',{name:'编辑'+newName,exact:true}).click();
      await input.fill('取消的输入');await page.getByRole('button',{name:'取消改名',exact:true}).click();
      await page.getByRole('button',{name:'编辑'+newName,exact:true}).click();
      if(await input.inputValue()!==newName)throw Error('Cancel no longer discards editing');
      await page.screenshot({path:'output/playwright/v13-ui-recovery-20261014/group-'+width+'.png',fullPage:true});
      await page.getByRole('button',{name:'取消改名',exact:true}).click();
      await page.reload();await page.getByText(/^管理分组/).click();await page.getByRole('button',{name:'编辑'+newName,exact:true}).waitFor();
      results.push({width,conflict:true,failedRestoreRetained:true,restore:true,revisionAcknowledged:true,cancel:true,reload:true});
    } finally {await other.close();}
  }
  return {scenario:'group-archive-recovery',results};
}
