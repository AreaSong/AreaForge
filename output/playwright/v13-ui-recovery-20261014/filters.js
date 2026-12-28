async page => {
  const results=[];
  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:950});
    await page.goto('http://127.0.0.1:43171/roadmap/allocation');
    const subject=page.getByRole('combobox',{name:'科目筛选',exact:true}),status=page.getByRole('combobox',{name:'状态筛选',exact:true});
    await subject.waitFor();
    const selected=await subject.locator('option').nth(1).getAttribute('value');
    let release,captured,finish;
    const held=new Promise(r=>release=r),ready=new Promise(r=>captured=r),done=new Promise(r=>finish=r);
    await page.route('**/roadmap/allocation?**',async route=>{
      const u=new URL(route.request().url());if(!u.searchParams.get('subjectId')||u.searchParams.has('status'))return route.continue();
      const response=await route.fetch();captured();await held;
      try{await route.fulfill({response});}finally{finish();}
    },{times:1});
    await subject.selectOption(selected);await ready;
    await status.selectOption('done');
    await page.waitForURL(u=>u.searchParams.get('status')==='done');
    release();await done;await page.unroute('**/roadmap/allocation?**');
    if(new URL(page.url()).searchParams.get('subjectId')!==selected)throw Error('Subject lost during rapid filters');
    await page.reload();await subject.waitFor();
    if(await subject.inputValue()!==selected||await status.inputValue()!=='done')throw Error('Filters not restored');
    const search=page.getByRole('searchbox',{name:'搜索任务',exact:true});
    for(const q of ['回归甲','回归乙']){await search.fill(q);await page.getByRole('button',{name:'搜索',exact:true}).click();await page.waitForURL(u=>u.searchParams.get('q')===q);}
    await page.goBack();await page.waitForURL(u=>u.searchParams.get('q')==='回归甲');
    await page.waitForFunction(()=>document.querySelector('input[type="search"]')?.value==='回归甲');
    await page.goForward();await page.waitForURL(u=>u.searchParams.get('q')==='回归乙');
    await page.waitForFunction(()=>document.querySelector('input[type="search"]')?.value==='回归乙');
    await subject.selectOption('');await page.waitForURL(u=>!u.searchParams.has('subjectId'));
    if(new URL(page.url()).searchParams.get('status')!=='done'||new URL(page.url()).searchParams.get('q')!=='回归乙')throw Error('Clearing one filter lost unrelated values');
    await page.screenshot({path:'output/playwright/v13-ui-recovery-20261014/filters-'+width+'.png',fullPage:true});
    results.push({width,rapid:true,reload:true,back:true,forward:true,clearOne:true});
  }
  return {scenario:'rapid-filters-history',results};
}
