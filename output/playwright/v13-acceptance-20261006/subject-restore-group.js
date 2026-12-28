async page=>{
 const response=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'恢复',exact:true}).click();const r=await response;const body=await r.json();
 await page.reload();await page.getByText('管理分组（2）',{exact:true}).click();
 return {status:r.status(),body,snapshot:await page.locator('main').first().ariaSnapshot()};
}
