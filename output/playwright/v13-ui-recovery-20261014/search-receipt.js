async page=>{
 const results=[];
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:950});await page.goto('http://127.0.0.1:43171/roadmap/allocation');
  const input=page.getByRole('searchbox',{name:'搜索任务',exact:true});await input.waitFor();
  let release,captured,finish;const held=new Promise(r=>release=r),ready=new Promise(r=>captured=r),done=new Promise(r=>finish=r);
  await page.route('**/roadmap/allocation?**',async route=>{const r=await route.fetch();captured();await held;try{await route.fulfill({response:r});}finally{finish();}},{times:1});
  await input.fill('提交的搜索甲');await page.getByRole('button',{name:'搜索',exact:true}).click();await ready;
  await input.fill('等待期间未提交的乙');release();await done;
  await page.waitForURL(u=>u.searchParams.get('q')==='提交的搜索甲');
  await page.getByRole('heading',{name:'投入安排',exact:true}).waitFor();
  if(await input.inputValue()!=='等待期间未提交的乙')throw Error('Search receipt overwrote newer input');
  await page.unroute('**/roadmap/allocation?**');
  await page.getByRole('button',{name:'搜索',exact:true}).click();await page.waitForURL(u=>u.searchParams.get('q')==='等待期间未提交的乙');
  await page.goBack();await page.waitForURL(u=>u.searchParams.get('q')==='提交的搜索甲');
  await page.waitForFunction(()=>document.querySelector('input[type="search"]')?.value==='提交的搜索甲');
  results.push({width,lateReceiptPreserved:true,explicitResubmit:true,back:true});
 }
 return{scenario:'search-receipt-input',results};
}
