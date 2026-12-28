async page=>{
 await page.setViewportSize({width:390,height:844});await page.goto('http://127.0.0.1:43171/settings/exams');
 const button=page.getByRole('button',{name:'合并到“边界重复科目”',exact:true});await button.waitFor();if(await button.isDisabled())throw Error('52-subject set remains blocked');await button.click();
 const confirmation=await page.getByRole('dialog').innerText();if(!confirmation.includes('51 个来源'))throw Error(confirmation);
 const merge=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();const mr=await merge,mb=await mr.json();if(mr.status()!==200||mb.merge.archivedSubjectIds.length!==51)throw Error(JSON.stringify(mb));
 await page.getByRole('button',{name:'撤销合并',exact:true}).first().waitFor();await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-failed-item-fixes-20261006/expanded-merge-390.png',fullPage:true});
 await page.getByRole('button',{name:'撤销合并',exact:true}).first().click();const undo=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/undo'));await page.getByRole('button',{name:'确认撤销合并',exact:true}).click();const ur=await undo,ub=await ur.json();if(ur.status()!==200||ub.undo.restoredSubjectIds.length!==51)throw Error(JSON.stringify(ub));
 await page.reload();await page.getByRole('button',{name:'合并到“边界重复科目”',exact:true}).waitFor();return{confirmation,mergeStatus:mr.status(),archived:mb.merge.archivedSubjectIds.length,operationId:mb.merge.operationId,undoStatus:ur.status(),restored:ub.undo.restoredSubjectIds.length};
}
