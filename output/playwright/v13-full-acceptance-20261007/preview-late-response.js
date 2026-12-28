async page=>{
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByRole('button',{name:'合并到“可编辑算法结构”',exact:true}).waitFor();
 const add=async title=>page.evaluate(async title=>{const r=await fetch('/api/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idempotencyKey:crypto.randomUUID(),subjectId:'cmuxj7ueu004801o2zc0i8a6g',title,type:'study',estimatedMinutes:5})});return r.status;},title);
 await page.getByRole('button',{name:'合并到“可编辑算法结构”',exact:true}).click();
 const addA=await add('迟到预览之前新增引用 A');
 let release;const held=new Promise(resolve=>{release=resolve;});
 let capturedResolve;const captured=new Promise(resolve=>{capturedResolve=resolve;});
 await page.route('**/settings/exams?**',async route=>{const response=await route.fetch();capturedResolve();await held;await route.fulfill({response});},{times:1});
 const first=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));
 await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();const firstResponse=await first;
 await captured;
 const blockedWhileRefresh=await page.getByRole('button',{name:'合并到“可编辑算法结构”',exact:true}).isDisabled();
 const addB=await add('迟到预览已生成后新增引用 B');
 release();
 await page.waitForFunction(()=>{const b=Array.from(document.querySelectorAll('button')).find(b=>b.textContent?.includes('合并到“'));return b&&!b.disabled;});
 if(await page.getByRole('dialog').count()) await page.getByRole('button',{name:'关闭对话框',exact:true}).click();
 await page.getByRole('button',{name:'合并到“可编辑算法结构”',exact:true}).click();
 const second=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));
 await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();const secondResponse=await second;
 const secondBody=await secondResponse.json();await page.unroute('**/settings/exams?**');
 return {addA,addB,firstStatus:firstResponse.status(),blockedWhileRefresh,latePreviewSubmitStatus:secondResponse.status(),latePreviewError:secondBody.error,realNetworkDelay:true,doesNotProve:'two simultaneous RSC refreshes completing in reverse order'};
}
