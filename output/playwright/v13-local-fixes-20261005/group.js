async page=>{
 const ok=(value,message)=>{if(!value)throw Error(message);};
 const a=await page.context().newPage();const b=await page.context().newPage();
 for(const p of[a,b]){p.setDefaultTimeout(8000);await p.goto('http://127.0.0.1:43171/settings/exams');await p.getByText('管理分组（3）',{exact:true}).click();await p.getByRole('button',{name:/^编辑工具与表达/}).click();}
 await a.getByRole('textbox',{name:'分组名称',exact:true}).fill('工具与表达（已核对A）');
 await b.getByRole('textbox',{name:'分组名称',exact:true}).fill('工具与表达（服务端B）');
 const bResponse=b.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await b.getByRole('button',{name:'保存分组名称',exact:true}).click();ok((await bResponse).status()===200,'B保存失败');
 const aResponse=a.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await a.getByRole('button',{name:'保存分组名称',exact:true}).click();const rejected=(await aResponse).status();ok(rejected===409,'旧版本应冲突');
 await a.getByRole('button',{name:'已核对，保留分组输入继续编辑',exact:true}).waitFor();
 ok(await a.getByRole('button',{name:'保存分组名称',exact:true}).isDisabled(),'核对前保存必须禁用');
 ok((await a.locator('[role="alert"]').allTextContents()).join('').includes('工具与表达（服务端B）'),'必须展示最新名称');
 ok(await a.getByRole('textbox',{name:'分组名称',exact:true}).inputValue()==='工具与表达（已核对A）','必须保留A输入');
 await a.setViewportSize({width:390,height:844});
  await a.getByRole('button',{name:'已核对，保留分组输入继续编辑',exact:true}).scrollIntoViewIfNeeded();
 await a.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-fixes-20261005/group-conflict.png',animations:'disabled'});
 await a.getByRole('button',{name:'已核对，保留分组输入继续编辑',exact:true}).click();
 const saved=a.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await a.getByRole('button',{name:'保存分组名称',exact:true}).click();ok((await saved).status()===200,'核对后应允许保存');
 await a.reload();await a.getByText('管理分组（3）',{exact:true}).click();await a.getByRole('button',{name:'编辑工具与表达（已核对A）',exact:true}).waitFor();
 await a.close();await b.close();return {id:'F7',conflict:rejected,blockedUntilAcknowledged:true,persisted:true};
}
