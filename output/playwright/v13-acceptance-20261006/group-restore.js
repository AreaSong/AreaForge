async page=>{
 const p=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'恢复语言研究',exact:true}).click();const r=await p;const body=await r.json();
 await page.reload();await page.getByText(/^管理分组/).click();
 return {status:r.status(),body,snapshot:await page.locator('main').first().ariaSnapshot()};
}
