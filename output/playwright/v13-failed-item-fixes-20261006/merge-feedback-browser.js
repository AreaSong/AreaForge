async page=>{
 await page.goto('http://127.0.0.1:43171/settings/exams');const merge=page.getByRole('button',{name:'合并到“可编辑算法结构”',exact:true});await merge.waitFor();await merge.click();
 let committed;await page.route('**/subject-merges',async route=>{if(route.request().method()!=='POST')return route.continue();const r=await route.fetch();committed={status:r.status(),body:await r.json()};await route.abort('failed');},{times:1});
 await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();await page.getByText(/未能确认合并结果/).waitFor();await page.unroute('**/subject-merges');
 const mergeMessage=await page.getByText(/未能确认合并结果/).innerText();if(committed.status!==200)throw Error(JSON.stringify(committed));
 await merge.click();const retry=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();const mr=await retry,mb=await mr.json();if(mr.status()!==200||mb.merge.operationId!==committed.body.merge.operationId)throw Error('Merge retry was not same operation');
 await page.getByRole('button',{name:'撤销合并',exact:true}).first().click();let undone;
 await page.route('**/undo',async route=>{const r=await route.fetch();undone={status:r.status(),body:await r.json()};await route.abort('failed');},{times:1});
 await page.getByRole('button',{name:'确认撤销合并',exact:true}).click();await page.getByText(/未能确认撤销结果/).waitFor();await page.unroute('**/undo');
 const undoMessage=await page.getByText(/未能确认撤销结果/).innerText();if(undone.status!==200)throw Error(JSON.stringify(undone));
 await page.getByRole('button',{name:'撤销合并',exact:true}).first().click();const undoRetry=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/undo'));await page.getByRole('button',{name:'确认撤销合并',exact:true}).click();const ur=await undoRetry,ub=await ur.json();if(ur.status()!==200||ub.undo.operationId!==mb.merge.operationId)throw Error('Undo retry identity changed');
 return{mergeMessage,undoMessage,operationId:mb.merge.operationId,mergeStatus:committed.status,mergeRetry:mr.status(),migratedCounts:mb.merge.migratedReferenceCounts,undoStatus:undone.status,undoRetry:ur.status(),restoredCounts:ub.undo.restoredReferenceCounts};
}
