async page=>{
 const cases=[];
 for(const [path,name] of [['/roadmap/allocation','新建投入：把下一步行动放入长期计划'],['/knowledge/resources','添加学习资料：上传文件或保存外部资料']]){
  await page.goto('http://127.0.0.1:43171'+path);await page.getByRole('link',{name,exact:true}).waitFor();
  await page.getByRole('link',{name,exact:true}).click();
  let softNavigationOpened=true;
  try{await page.getByRole('dialog').waitFor({state:'visible',timeout:1500});}catch{softNavigationOpened=false;}
  const url=page.url();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-acceptance-20261005/drawer-missing-'+path.replaceAll('/','_')+'.png',animations:'disabled'});
  await page.reload();await page.getByRole('dialog').waitFor({state:'visible'});
  cases.push({path,url,softNavigationOpened,reloadOpened:true,pass:softNavigationOpened});
  await page.keyboard.press('Escape');
 }
 await page.goto('http://127.0.0.1:43171/today');
 return {cases};
}
