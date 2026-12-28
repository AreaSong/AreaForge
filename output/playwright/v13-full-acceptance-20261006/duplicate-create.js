async page=>{
 await page.getByRole('textbox',{name:'新科目名称',exact:true}).fill('可编辑算法结构');
 const p=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subjects'));
 await page.getByRole('button',{name:'添加科目',exact:true}).click();const r=await p;const body=await r.json();
 await page.reload();await page.getByRole('heading',{name:'重复科目检查',exact:true}).waitFor();
 return {status:r.status(),body,text:await page.locator('main').first().innerText()};
}
