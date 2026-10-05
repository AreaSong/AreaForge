async page => {
 const sent=[];
 page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/subject-merges'))sent.push(JSON.parse(r.postData()));});
 await page.route('**/settings/exams?*',async route=>{if(route.request().headers()['rsc']==='1')await page.waitForTimeout(8000);await route.continue();});
 const first=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));
 await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();const firstStatus=(await first).status();
 await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'合并到“数学分析”',exact:true}).click();
 const second=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));
 await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();const secondStatus=(await second).status();
 await page.evaluate(r=>window.__v13StaleReopen=r,{firstStatus,secondStatus,sent:sent.map(x=>({snapshotHash:x.snapshotHash,expectedWorkspaceRevision:x.expectedWorkspaceRevision})),sameSnapshot:sent.length===2&&sent[0].snapshotHash===sent[1].snapshotHash});
 await page.screenshot({path:'output/playwright/v13-acceptance-20261005/stale-reopen.png',fullPage:true});
 await page.unroute('**/settings/exams?*');
}
