async page=>{
 const f=__FIXTURE__,base='http://127.0.0.1:43171';await page.goto(base+'/settings/exams');
 await page.getByRole('button',{name:'合并到“数学”',exact:true}).click();
 const waiting=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));
 await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();const r=await waiting;const merged=await r.json();
 await page.getByRole('button',{name:'撤销合并',exact:true}).first().waitFor();
 const api=await page.evaluate(async({f,path,command})=>{
  const replay=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
  const n=await fetch('/api/notes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subjectId:f.targetSubjectId,taskId:f.sourceIds.task,title:'合并后新建的关联卡片',content:'该卡片和任务的科目关联不能因撤销而损坏。',idempotencyKey:crypto.randomUUID()})});
  return {replayStatus:replay.status,noteStatus:n.status,note:await n.json()};
 },{f,path:new URL(r.url()).pathname,command:r.request().postDataJSON()});
 await page.reload();await page.getByText('不可自动撤销',{exact:true}).first().waitFor();
 const disabled=await page.getByRole('button',{name:'撤销合并',exact:true}).evaluateAll(xs=>xs.every(x=>x.disabled));
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-consistency-fixes-20261005/merge-blocked.png',fullPage:true});
 return {mergeStatus:r.status(),merged,api,disabled,body:await page.locator('main').first().innerText()};
}
