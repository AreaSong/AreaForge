async page=>{
 const records=[];
 for(const [theme,width] of [['standard',390],['contrast',320]]){
  await page.goto('http://127.0.0.1:43171/settings/learning');await page.getByText(theme==='standard'?'标准深色':'纯黑高对比',{exact:true}).click();await page.getByRole('button',{name:'保存体验设置',exact:true}).click();
  await page.setViewportSize({width,height:844});await page.goto('http://127.0.0.1:43171/knowledge/resources/cmuw3oij9003501lur3zs1p6y');await page.getByRole('button',{name:'整理资料',exact:true}).waitFor();
  await page.evaluate(async()=>{const r=(await(await fetch('/api/study-resources/cmuw3oij9003501lur3zs1p6y')).json()).resource;localStorage.setItem('areaforge.resource.draft.detail.v13-20261006-templates.'+r.id,JSON.stringify({version:1,updatedAt:Date.now(),value:{schemaVersion:1,baseRevision:r.revision,values:{title:r.title,category:'LEGACY',subjectId:r.subjectId||'',tags:r.tags.join('，'),taskIds:r.taskIds,noteIds:r.noteIds,mistakeIds:r.mistakeIds,syllabusNodeIds:r.syllabusNodeIds}}}));});
  await page.reload();const select=page.getByRole('combobox',{name:'资料类型',exact:true});await select.waitFor();await select.scrollIntoViewIfNeeded();
  const field=select.locator('xpath=ancestor::label[1]');await field.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-repair-20261006/category-'+theme+'-'+width+'.png'});
  const state=await select.evaluate(el=>({value:el.value,selectedText:el.selectedOptions[0]?.textContent,invalid:el.getAttribute('aria-invalid'),described:!!document.getElementById(el.getAttribute('aria-describedby')),overflow:document.documentElement.scrollWidth>innerWidth}));
  if(state.value!=='LEGACY'||state.selectedText!=='请选择支持的资料类型'||state.overflow)throw Error('Bad recovery layout');records.push({theme,width,...state});
  await page.getByRole('button',{name:'放弃编辑',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'放弃并清除草稿',exact:true}).click();await page.getByRole('button',{name:'整理资料',exact:true}).waitFor();
 }
 await page.goto('http://127.0.0.1:43171/settings/learning');await page.getByText('标准深色',{exact:true}).click();await page.getByRole('button',{name:'保存体验设置',exact:true}).click();
 return {pass:true,records,cleanup:'injected drafts discarded through confirmation; standard theme restored'};
}
