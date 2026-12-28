async page => {
  const results=[];
  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:950});
    await page.goto('http://127.0.0.1:43171/roadmap/reviews/daily');
    const summary=page.getByRole('textbox',{name:'今天实际推进了什么',exact:true});
    await summary.waitFor();
    const before='提交时的判断 '+width, after=before+'；回执等待期间的新判断';
    await summary.fill(before);
    await page.getByRole('textbox',{name:'哪里偏离了计划',exact:true}).fill('等待期间会清空');
    await page.getByRole('textbox',{name:'明天应该继续做什么',exact:true}).fill('保持有效练习');
    await page.getByRole('textbox',{name:'即使状态不好，明天也必须完成的一个动作',exact:true}).fill('核对一个案例');
    const save=page.getByRole('button',{name:/^完成复盘$|^更新复盘与明日行动$/});
    await save.waitFor({state:'visible'});
    let release,captured,finish,server,method;
    const held=new Promise(r=>release=r),ready=new Promise(r=>captured=r),done=new Promise(r=>finish=r);
    await page.route('**/api/daily-reviews**',async route=>{
      method=route.request().method();if(!['POST','PATCH'].includes(method))return route.continue();
      const response=await route.fetch();server=await response.json();captured();await held;
      try{await route.fulfill({response});}finally{finish();}
    },{times:1});
    await save.click();await ready;
    if(!await summary.isEnabled())throw Error('Saving unexpectedly locks editing');
    await summary.fill(after);
    await page.getByRole('textbox',{name:'哪里偏离了计划',exact:true}).fill('');
    release();await done;
    await page.getByText('已保存提交时的复盘；后续修改仍为本地草稿，请再次保存。',{exact:true}).waitFor();
    if(await summary.inputValue()!==after || server.review.summary!==before)throw Error('Late receipt overwrote input or submitted wrong snapshot');
    await save.waitFor({state:'visible'});
    await page.getByText('已保存提交时的复盘；后续修改仍为本地草稿，请再次保存。',{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:'output/playwright/v13-ui-recovery-20261014/review-'+width+'.png',fullPage:true});
    await page.unroute('**/api/daily-reviews**');
    await page.reload();await summary.waitFor();
    await page.waitForFunction(expected=>document.querySelector('[name="summary"]')?.value===expected,after);
    if(await page.getByRole('textbox',{name:'哪里偏离了计划',exact:true}).inputValue()!=='')throw Error('Cleared field was restored from old response');
    const nextResponse=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/api/daily-reviews/'));
    await save.click();const response=await nextResponse;const body=await response.json();
    if(!response.ok()||body.review.summary!==after||body.review.revision!==server.review.revision+1)throw Error('Second submit did not rebase revision');
    await save.waitFor({state:'visible'});
    await page.reload();await summary.waitFor();
    await page.waitForFunction(expected=>document.querySelector('[name="summary"]')?.value===expected,after);
    results.push({width,method,firstRevision:server.review.revision,nextRevision:body.review.revision,retained:true,reload:true,resubmit:true});
  }
  return {scenario:'review-late-receipt',results};
}
