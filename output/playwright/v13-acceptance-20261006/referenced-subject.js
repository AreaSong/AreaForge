async page=>{
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByRole('button',{name:'归档科学推理',exact:true}).click();
 const preview=await page.getByRole('dialog').innerText();
 const p=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'确认归档',exact:true}).click();const r=await p;const body=await r.json();
 await page.goto('http://127.0.0.1:43171/knowledge/cards/cmuw3laa0002y01lukyl1hpaj');await page.getByRole('heading',{level:1}).first().waitFor();const card=await page.locator('main').innerText();
 await page.goto('http://127.0.0.1:43171/roadmap/allocation/tasks/cmuw3c6rd000f01luq09s7lay');await page.getByRole('heading',{level:1}).first().waitFor();const task=await page.locator('main').innerText();
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByText(/^已归档科目/).click();
 const rr=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'恢复',exact:true}).click();const restored=await rr;const restoreBody=await restored.json();
 return {preview,archiveStatus:r.status(),body,card,task,restoreStatus:restored.status(),restoreBody};
}
