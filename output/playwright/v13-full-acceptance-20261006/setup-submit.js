async page=>{
 const next=page.getByRole('button',{name:'下一步：检查已有数据',exact:true});
 await page.getByLabel('分组名称',{exact:true}).nth(0).fill('语言研究');
 await page.getByLabel('分组名称',{exact:true}).nth(1).fill('科学方法');
 for(const [i,name] of ['语言学基础','科学推理','写作实践'].entries()) await page.getByLabel('科目名称',{exact:true}).nth(i).fill(name);
 for(let i=0;i<3;i++) await page.getByRole('combobox',{name:'所属分组',exact:true}).nth(i).selectOption({label:i===0?'语言研究':'科学方法'});
 await page.getByLabel('科目名称',{exact:true}).nth(2).fill('语言学基础');const duplicateDisabled=await next.isDisabled();
 await page.getByLabel('科目名称',{exact:true}).nth(2).fill('长'.repeat(121));const longDisabled=await next.isDisabled();
 await page.getByLabel('科目名称',{exact:true}).nth(2).fill('论证写作');
 await page.getByRole('combobox',{name:'所属分组',exact:true}).nth(2).selectOption({label:'语言研究'});
 await page.reload();await page.getByLabel('科目名称',{exact:true}).nth(2).waitFor();
 const restored=await page.getByLabel('科目名称',{exact:true}).evaluateAll(n=>n.map(x=>x.value));
 const selectedTemplates=await page.getByRole('checkbox').evaluateAll(n=>n.filter(x=>x.checked).length);
 await next.click();await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).waitFor();
 let committedStatus;
 await page.route('**/api/exam-workspaces',async route=>{if(route.request().method()!=='POST')return route.continue();const r=await route.fetch();committedStatus=r.status();await route.abort('failed');},{times:1});
 await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).click();await page.getByText(/未能确认保存结果/).waitFor();
 const errorText=await page.locator('main').first().innerText();await page.unroute('**/api/exam-workspaces');
 const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/exam-workspaces')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).click();const response=await responsePromise;const body=await response.json();
 await page.waitForURL('**/today');await page.reload();await page.getByRole('heading',{name:'今日',exact:true}).waitFor();
 return {duplicateDisabled,longDisabled,restored,selectedTemplates,committedStatus,retryStatus:response.status(),body,errorText,today:await page.locator('main').first().innerText()};
}
