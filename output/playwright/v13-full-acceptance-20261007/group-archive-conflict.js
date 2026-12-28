async page=>{
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByText(/^管理分组/).click();
 await page.getByRole('button',{name:'编辑方法研究库',exact:true}).click();
 await page.getByRole('textbox',{name:'分组名称',exact:true}).fill('归档冲突后必须保留的名称');
 const other=await page.context().newPage();other.setDefaultTimeout(12000);await other.goto('http://127.0.0.1:43171/settings/exams');await other.getByText(/^管理分组/).click();
 await other.getByRole('button',{name:'归档方法研究库',exact:true}).click();
 const bp=other.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await other.getByRole('button',{name:'确认归档',exact:true}).click();const br=await bp;await br.json();
 const ap=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'保存分组名称',exact:true}).click();const ar=await ap;const body=await ar.json();
 await page.getByText('分组已被归档，你的输入仍保留。请先恢复分组。',{exact:true}).waitFor();
 const retainedBeforeCancel=await page.getByRole('textbox',{name:'分组名称',exact:true}).inputValue();
 const restoreAvailable=await page.getByRole('button',{name:'恢复方法研究库',exact:true}).count();
 await page.screenshot({path:'output/playwright/v13-full-acceptance-20261007/group-archive-conflict.png',fullPage:true});
 await page.getByRole('button',{name:'取消改名',exact:true}).click();const rp=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'恢复方法研究库',exact:true}).click();const rr=await rp;await rr.json();await page.getByRole('button',{name:'编辑方法研究库',exact:true}).waitFor();
 await page.getByRole('button',{name:'编辑方法研究库',exact:true}).click();
 const afterRecovery=await page.getByRole('textbox',{name:'分组名称',exact:true}).inputValue();await other.close();
 return {archiveStatus:br.status(),staleStatus:ar.status(),body,retainedBeforeCancel,restoreAvailableWhileEditing:restoreAvailable,restoreStatus:rr.status(),afterRecovery,inputLost:afterRecovery!==retainedBeforeCancel};
}
