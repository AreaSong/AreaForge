async page=>{
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByText(/^管理分组/).click();
 await page.getByRole('button',{name:'编辑科学方法',exact:true}).click();
 await page.getByRole('textbox',{name:'分组名称',exact:true}).fill('科学方法 A 待核对');
 const other=await page.context().newPage();other.setDefaultTimeout(12000);
 await other.goto('http://127.0.0.1:43171/settings/exams');await other.getByText(/^管理分组/).click();
 await other.getByRole('button',{name:'编辑科学方法',exact:true}).click();
 await other.getByRole('textbox',{name:'分组名称',exact:true}).fill('科学方法 B 最新');
 const p=other.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await other.getByRole('button',{name:'保存分组名称',exact:true}).click();const r=await p;await other.getByRole('button',{name:'编辑科学方法 B 最新',exact:true}).waitFor();
 const stale=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'保存分组名称',exact:true}).click();const s=await stale;const error=await s.json();
 await page.getByRole('button',{name:'已核对，保留分组输入继续编辑',exact:true}).waitFor();
 const retained=await page.getByRole('textbox',{name:'分组名称',exact:true}).inputValue();
 const blocked=await page.getByRole('button',{name:'保存分组名称',exact:true}).isDisabled();
 await page.getByRole('button',{name:'已核对，保留分组输入继续编辑',exact:true}).click();
 const retry=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'保存分组名称',exact:true}).click();const rr=await retry;
 await page.getByRole('button',{name:'编辑科学方法 A 待核对',exact:true}).waitFor();await other.close();
 return {otherStatus:r.status(),staleStatus:s.status(),error,retained,saveBlockedUntilAcknowledged:blocked,retryStatus:rr.status()};
}
