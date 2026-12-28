async page=>{
 page.on("dialog",dialog=>dialog.accept());
 await page.getByRole('textbox',{name:'标题',exact:true}).fill('资料编辑恢复验证');
 await page.getByRole('combobox',{name:'资料类型',exact:true}).selectOption('SUMMARY');
 await page.route('**/api/study-resources/*',route=>route.request().method()==='PATCH'?route.abort('failed'):route.continue(),{times:1});
 await page.getByRole('button',{name:'保存资料整理',exact:true}).click();
 await page.getByText('资料整理保存失败，本地输入仍保留',{exact:true}).waitFor();
 await page.unroute('**/api/study-resources/*');
 const retained=await page.getByRole('textbox',{name:'标题',exact:true}).inputValue();
 await page.reload();await page.getByRole('textbox',{name:'标题',exact:true}).waitFor();
 const restored=await page.getByRole('textbox',{name:'标题',exact:true}).inputValue();
 const response=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/study-resources/'));
 await page.getByRole('button',{name:'保存资料整理',exact:true}).click();const r=await response;const body=await r.json();
 await page.reload();await page.getByRole('heading',{name:'资料编辑恢复验证',exact:true}).waitFor();
 await page.getByRole('button',{name:'整理资料',exact:true}).click();
 await page.getByRole('textbox',{name:'标题',exact:true}).fill('未知资料分类草稿');
 await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.startsWith('areaforge.resource.')&&localStorage.getItem(k).includes('未知资料分类草稿')));
 const key=await page.evaluate(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('areaforge.resource.')&&localStorage.getItem(k).includes('未知资料分类草稿'));const v=JSON.parse(localStorage.getItem(k));v.value.values.category='LEGACY';localStorage.setItem(k,JSON.stringify(v));return k;});
 await page.reload();await page.getByRole('textbox',{name:'标题',exact:true}).waitFor();
 const shownCategory=await page.getByRole('combobox',{name:'资料类型',exact:true}).inputValue();
 const failed=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/study-resources/'));
 await page.getByRole('button',{name:'保存资料整理',exact:true}).click();const f=await failed;const failure=await f.json();
 const text=await page.locator('main').innerText();await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-acceptance-20261006/unknown-resource-draft.png',fullPage:true});
 await page.getByRole('combobox',{name:'资料类型',exact:true}).selectOption('SUMMARY');
 const recovery=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/study-resources/'));
 await page.getByRole('button',{name:'保存资料整理',exact:true}).click();const rr=await recovery;
 return {retained,restored,status:r.status(),category:body.resource?.category,key,shownCategory,unknownStatus:f.status(),failure,text,reselectedStatus:rr.status(),evidence:'unknown category injected into synthetic local draft, not database historical value'};
}
