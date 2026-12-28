async page=>{
 const results=[];const warning='当前资料类型已不受支持，请重新选择；其他输入已保留。';
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:43171/knowledge/resources/cmuwbdqnp004m01n5l4u6oka8');await page.getByRole('button',{name:'整理资料',exact:true}).waitFor();
 const base=await page.evaluate(async()=>{const r=(await(await fetch('/api/study-resources/cmuwbdqnp004m01n5l4u6oka8')).json()).resource;localStorage.setItem('areaforge.resource.draft.detail.v13-full-20261006-templates.'+r.id,JSON.stringify({version:1,updatedAt:Date.now(),value:{schemaVersion:1,baseRevision:r.revision,values:{title:'分类恢复修复验证',category:'LEGACY',subjectId:r.subjectId||'',tags:r.tags.join('，'),taskIds:r.taskIds,noteIds:r.noteIds,mistakeIds:r.mistakeIds,syllabusNodeIds:r.syllabusNodeIds}}}));return r;});
 await page.reload();await page.getByText(warning,{exact:true}).first().waitFor();
 const value=await page.getByRole('combobox',{name:'资料类型',exact:true}).inputValue();const disabled=await page.getByRole('button',{name:'保存资料整理',exact:true}).isDisabled();const retained=await page.getByRole('textbox',{name:'标题',exact:true}).inputValue();
 if(value!=='LEGACY'||!disabled||retained!=='分类恢复修复验证')throw Error('Unknown detail state lost');
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261006/resource-detail-390.png',fullPage:true});
 await page.getByRole('combobox',{name:'资料类型',exact:true}).selectOption('SUMMARY');
 const saved=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/study-resources/'));
 await page.getByRole('button',{name:'保存资料整理',exact:true}).click();const response=await saved;const body=await response.json();if(response.status()!==200)throw Error(JSON.stringify(body));await page.getByRole('button',{name:'整理资料',exact:true}).waitFor();
 results.push({case:'detail',value,disabled,retained,status:response.status(),category:body.resource.category});
 await page.goto('http://127.0.0.1:43171/knowledge/resources');await page.getByRole('heading',{name:'资料',exact:true}).waitFor();
 await page.evaluate(subjectId=>localStorage.setItem('areaforge.resource.draft.form.v13-full-20261006-templates',JSON.stringify({version:1,updatedAt:Date.now(),value:{mode:'link',subjectId,category:'LEGACY',tags:'恢复',linkTitle:'创建草稿恢复复验',linkUrl:'https://example.test/repair-classification'}})),base.subjectId);
 await page.reload();await page.getByText(warning,{exact:true}).first().waitFor();
 const createDisabled=await page.getByRole('button',{name:'创建外链资料',exact:true}).isDisabled();if(!createDisabled)throw Error('Unknown create was enabled');
 await page.getByRole('combobox',{name:'资料类型',exact:true}).selectOption('COURSE');
 const created=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/study-resources/links'));
 await page.getByRole('button',{name:'创建外链资料',exact:true}).click();const cr=await created;const createdBody=await cr.json();if(cr.status()!==201)throw Error(JSON.stringify(createdBody));await page.waitForURL('**/knowledge/resources/**');await page.getByRole('button',{name:'整理资料',exact:true}).waitFor();
 results.push({case:'create',disabled:createDisabled,status:cr.status(),category:createdBody.resource.category});
 return {pass:true,results,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)};
}
