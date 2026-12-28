async page=>{
 await page.getByRole('textbox',{name:'工作区名称',exact:true}).waitFor();await page.setViewportSize({width:320,height:760});
 const before=await page.evaluate(async()=>{const r=await fetch('/api/exam-workspaces');return {status:r.status,body:await r.json()}});
 const template=page.getByRole('checkbox',{name:/计算机统考 408/});await template.check();const rows=await page.getByRole('textbox',{name:'科目名称',exact:true}).count();
 const after=await page.evaluate(async()=>{const r=await fetch('/api/exam-workspaces');return {status:r.status,body:await r.json()}});
 await template.uncheck();for(let i=0;i<4;i++)await page.getByRole('button',{name:/^删除科目/}).last().click();await page.getByRole('button',{name:/^删除分组/}).click();
 const nextDisabled=await page.getByRole('button',{name:'下一步：检查已有数据',exact:true}).isDisabled();
 await page.reload();await page.getByRole('textbox',{name:'工作区名称',exact:true}).waitFor();
 return {before,after,rows,nextDisabled,afterReloadSubjects:await page.getByRole('textbox',{name:'科目名称',exact:true}).count(),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)};
}
