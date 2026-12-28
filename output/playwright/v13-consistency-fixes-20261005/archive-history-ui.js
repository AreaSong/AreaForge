async page=>{
 const base='http://127.0.0.1:43171';
 await page.goto(base+'/settings/exams');await page.getByRole('button',{name:'归档科学推理',exact:true}).click();
 let response=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'确认归档',exact:true}).click();const archiveStatus=(await response).status();
 await page.goto(base+'/today');await page.getByRole('heading',{name:'今日',exact:true}).waitFor();
 const today=await page.locator('main').first().innerText();
 await page.goto(base+'/roadmap/reviews/daily');await page.getByText('38 分钟',{exact:true}).first().waitFor();
 const review=await page.locator('main').first().innerText();
 await page.goto(base+'/settings/exams');
 await page.getByText('已归档科目（1）',{exact:true}).click();
 response=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'恢复',exact:true}).click();const restoreStatus=(await response).status();
 await page.goto(base+'/today');await page.getByRole('heading',{name:'今日',exact:true}).waitFor();
 const restored=await page.locator('main').first().innerText();
 return {archiveStatus,restoreStatus,today,review,restored};
}
