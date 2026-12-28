async page=>{
 const p=await page.context().newPage();p.setDefaultTimeout(8000);
 await p.goto('http://127.0.0.1:43171/roadmap/allocation?taskId=cmuuu340a000f01li4orw75iu&createMinimum=1');
 await p.getByRole('button',{name:'关闭抽屉',exact:true}).click();
 await p.waitForURL(url=>!url.searchParams.has('createMinimum'));
 if(new URL(p.url()).searchParams.get('taskId')!=='cmuuu340a000f01li4orw75iu')throw Error('关闭创建不应关闭详情');
 await p.getByRole('link',{name:'新建投入：把下一步行动放入长期计划',exact:true}).click();
 await p.getByRole('textbox',{name:'标题',exact:true}).fill('提交期间关闭保护回归');
 let release,capturedResolve;const held=new Promise(r=>release=r);const captured=new Promise(r=>capturedResolve=r);
 await p.route('**/api/tasks',async route=>{const response=await route.fetch();capturedResolve();await held;await route.fulfill({response});},{times:1});
 const submitted=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/tasks'));
 await p.getByRole('button',{name:'新建任务',exact:true}).click();await captured;
 await p.getByRole('button',{name:'关闭抽屉',exact:true}).click();
 if(!await p.getByRole('dialog').isVisible())throw Error('提交中不得切换草稿上下文');
 release();const response=await submitted;
 await p.waitForURL('**/roadmap/allocation/tasks/**');await p.getByRole('heading',{name:'提交期间关闭保护回归',exact:true}).waitFor();
 const result={id:'F3-extra',detailPreserved:true,closeBlockedDuringSubmit:true,status:response.status(),url:p.url()};await p.close();return result;
}
