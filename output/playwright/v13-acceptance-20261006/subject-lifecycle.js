async page=>{
 const archive=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'确认归档',exact:true}).click();const ar=await archive;const archiveBody=await ar.json();
 await page.reload();await page.getByRole('button',{name:'恢复',exact:true}).waitFor();
 const restore=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'恢复',exact:true}).click();const rr=await restore;const restoreBody=await rr.json();
 await page.reload();await page.getByText('管理分组（2）',{exact:true}).click();
 return {archiveStatus:ar.status(),archiveBody,restoreStatus:rr.status(),restoreBody,snapshot:await page.locator('main').first().ariaSnapshot()};
}
