async (page,role)=>{
 await page.getByRole('heading',{name:'建立考试工作区',exact:true}).waitFor();await page.setViewportSize({width:390,height:844});
 const custom=role==='merge';
 await page.getByRole('textbox',{name:'工作区名称',exact:true}).fill(custom?'接管自定义分组复验':'接管默认分组复验');
 if(custom){await page.getByRole('button',{name:'添加分组',exact:true}).click();await page.getByRole('textbox',{name:'分组名称',exact:true}).fill('手动命名的计算研究');await page.getByRole('textbox',{name:'内部标识',exact:true}).fill('408');}
 const selectedTemplates=await page.getByRole('checkbox').evaluateAll(n=>n.filter(x=>x.checked).length);if(selectedTemplates!==0)throw Error('Template not blank');
 await page.getByRole('button',{name:'下一步：检查已有数据',exact:true}).click();
 const preview=await page.locator('main').first().innerText();
 if(!preview.includes(custom?'使用本次已配置分组':'额外创建分组')||!preview.includes('即使未选择模板'))throw Error('Missing impact');
 const before=await page.evaluate(async()=>{const r=await fetch('/api/exam-workspaces');return await r.json();});
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-repair-20261006/legacy-preview-'+role+'.png',fullPage:true});
 const p=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/exam-workspaces'));
 await page.getByRole('button',{name:'沿用已有数据并完成',exact:true}).click();const response=await p;const body=await response.json();if(response.status()!==201)throw Error(JSON.stringify(body));
 await page.waitForURL('**/today');await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByRole('heading',{name:'考试与科目',exact:true}).waitFor();
 return {role,selectedTemplates,preview,before,status:response.status(),body,after:await page.locator('main').first().innerText(),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)};
}
