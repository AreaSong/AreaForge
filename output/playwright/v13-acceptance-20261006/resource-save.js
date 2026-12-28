async page=>{
 await page.getByRole('textbox',{name:'标题',exact:true}).waitFor();
 const restored=await page.getByRole('textbox',{name:'标题',exact:true}).inputValue();
 const response=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/study-resources/'));
 await page.getByRole('button',{name:'保存资料整理',exact:true}).click();const r=await response;const body=await r.json();
 await page.getByRole('button',{name:'整理资料',exact:true}).waitFor();await page.reload();await page.getByRole('button',{name:'整理资料',exact:true}).waitFor();
 const persisted=await page.locator('main').innerText();
 await page.getByRole('button',{name:'整理资料',exact:true}).click();await page.getByRole('textbox',{name:'标题',exact:true}).fill('未知资料分类草稿');
 await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('areaforge.resource.')&&localStorage.getItem(k).includes('未知资料分类草稿')));
 const key=await page.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('areaforge.resource.')&&localStorage.getItem(k).includes('未知资料分类草稿'));const v=JSON.parse(localStorage.getItem(k));v.value.values.category='LEGACY';localStorage.setItem(k,JSON.stringify(v));return k;});
 return {restored,status:r.status(),category:body.resource?.category,persisted,key,injected:'synthetic local draft only'};
}
