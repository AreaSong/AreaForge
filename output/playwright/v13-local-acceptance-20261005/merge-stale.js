async page=>{
  const taskPath='/api/tasks/cmuuwqarj000kyertdrjnwpgy';
  const detail=await page.evaluate(async path=>{const d=(await(await fetch(path)).json()).detail;return {...d.task,updatedAt:d.updatedAt};},taskPath);
  const changed=await page.evaluate(async ({path,task})=>{const r=await fetch(path,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedStatus:task.status,expectedUpdatedAt:task.updatedAt,title:'预览之后修改的引用'})});return {status:r.status,body:await r.json()};},{path:taskPath,task:detail});
  if(changed.status!==200) return {fixtureMutationStatus:changed.status,error:changed.body};
  const confirmation=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/subject-merges'));
  await page.getByRole('button',{name:'确认迁移并软归档',exact:true}).click();
  const response=await confirmation;
  const error=await response.json();
  const dialog=page.getByRole('dialog');
  if(await dialog.isVisible()) await page.getByRole('button',{name:'关闭对话框',exact:true}).click();
  await page.waitForFunction(()=>{const b=Array.from(document.querySelectorAll('button')).find(b=>b.textContent?.includes('合并到“'));return b&&!b.disabled;});
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'合并到“可编辑算法结构”',exact:true}).click();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-acceptance-20261005/merge-mobile-confirm.png',fullPage:true});
  return {fixtureMutationStatus:changed.status,staleStatus:response.status(),error,reopened:true,body:await dialog.innerText()};
}
