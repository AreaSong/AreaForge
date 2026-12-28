async page=>{
 const resourceId=page.url().split('/').at(-1);
 const seed=await page.evaluate(async id=>{
   const response=await fetch('/api/study-resources/'+id);const body=await response.json();const r=body.resource;
   if(!r)throw Error('Missing resource DTO');
   const key='areaforge.resource.draft.detail.v13-20261006-templates.'+id;
   localStorage.setItem(key,JSON.stringify({version:1,updatedAt:Date.now(),value:{schemaVersion:1,baseRevision:r.revision,values:{title:'未知资料分类草稿复现',category:'LEGACY',subjectId:r.subjectId||'',tags:r.tags.join('，'),taskIds:r.taskIds,noteIds:r.noteIds,mistakeIds:r.mistakeIds,syllabusNodeIds:r.syllabusNodeIds}}}));
   return {category:r.category,revision:r.revision};
 },resourceId);
 await page.reload();await page.getByRole('textbox',{name:'标题',exact:true}).waitFor();
 const shownCategory=await page.getByRole('combobox',{name:'资料类型',exact:true}).inputValue();
 const failed=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/study-resources/'));
 await page.getByRole('button',{name:'保存资料整理',exact:true}).click();const f=await failed;const body=await f.json();
 await page.getByText('INVALID_REQUEST',{exact:true}).waitFor();const failureText=await page.locator('main').innerText();
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-acceptance-20261006/unknown-resource-draft.png',fullPage:true});
 await page.getByRole('combobox',{name:'资料类型',exact:true}).selectOption('SUMMARY');const recovered=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/study-resources/'));
 await page.getByRole('button',{name:'保存资料整理',exact:true}).click();const rr=await recovered;await page.getByRole('button',{name:'整理资料',exact:true}).waitFor();
 return {seed,shownCategory,status:f.status(),body,failureText,reselectedStatus:rr.status(),scope:'injected synthetic browser local draft; database enum was never altered'};
}
