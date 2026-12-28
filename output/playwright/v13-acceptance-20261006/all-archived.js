async page=>{
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'归档旧数据结构',exact:true}).click();
 const p=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'确认归档',exact:true}).click();const r=await p;const body=await r.json();if(!r.ok())return {archiveStatus:r.status(),body,ui:await page.locator('body').innerText(),scope:'last active subject protection'};
 await page.reload();await page.getByRole('heading',{name:'考试与科目',exact:true}).waitFor();
 const settings=await page.locator('main').first().innerText();
 await page.goto('http://127.0.0.1:43171/focus');await page.locator('main').waitFor();
 const focus=await page.locator('main').innerText();
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByText(/^已归档科目/).click();
 const restore=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'恢复',exact:true}).click();const rr=await restore;
 return {archiveStatus:r.status(),body,settings,focus,restoreStatus:rr.status()};
}
