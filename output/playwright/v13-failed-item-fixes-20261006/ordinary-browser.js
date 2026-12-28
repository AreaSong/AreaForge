async page=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByText(/^管理分组/).click();
 await page.getByRole('textbox',{name:'新分组名称',exact:true}).fill('终验失效选择回归组');
 const groupCreated=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-groups'));
 await page.getByRole('button',{name:'添加分组',exact:true}).click();const gr=await groupCreated,gb=await gr.json();if(gr.status()!==201)throw Error(JSON.stringify(gb));
 await page.reload();await page.getByText(/^管理分组/).click();
 await page.getByRole('combobox',{name:'分组',exact:true}).selectOption(gb.group.id);
 await page.getByRole('textbox',{name:'新科目名称',exact:true}).fill('终验失效选择回归科目');
 await page.getByRole('button',{name:'归档终验失效选择回归组',exact:true}).click();
 const archived=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'确认归档',exact:true}).click();await archived;
 await page.getByRole('button',{name:'恢复终验失效选择回归组',exact:true}).waitFor();
 const shown=await page.getByRole('combobox',{name:'分组',exact:true}).inputValue();
 const added=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subjects'));
 await page.getByRole('button',{name:'添加科目',exact:true}).click();const ar=await added,ab=await ar.json();
 if(shown!==''||ar.status()!==201||ar.request().postDataJSON().groupId!==null||ab.subject.groupId!==null)throw Error(JSON.stringify({shown,ab}));
 await page.reload();await page.getByText(/^管理分组/).click();const restored=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'恢复终验失效选择回归组',exact:true}).click();await restored;
 await page.getByRole('button',{name:'归档终验失效选择回归组',exact:true}).waitFor();
 const afterRestore=await page.getByRole('combobox',{name:'分组',exact:true}).inputValue();if(afterRestore!=='')throw Error('Restoring group reselected stale group');
 await page.getByRole('textbox',{name:'新科目名称',exact:true}).fill('终验保存回执回归科目');let commit;
 await page.route('**/subjects',async route=>{if(route.request().method()!=='POST')return route.continue();const r=await route.fetch();commit={status:r.status(),body:await r.json()};await route.abort('failed');},{times:1});
 await page.getByRole('button',{name:'添加科目',exact:true}).click();await page.getByText(/未能确认保存结果/).waitFor();await page.unroute('**/subjects');
 const failureMessage=await page.getByText(/未能确认保存结果/).innerText();const retained=await page.getByRole('textbox',{name:'新科目名称',exact:true}).inputValue();
 await page.reload();await page.getByRole('button',{name:'编辑终验保存回执回归科目',exact:true}).waitFor();
 return{groupId:gb.group.id,subjectId:ab.subject.id,shown,submittedGroupId:ar.request().postDataJSON().groupId,addStatus:ar.status(),afterRestore,commitStatus:commit.status,retained,failureMessage,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)};
}
