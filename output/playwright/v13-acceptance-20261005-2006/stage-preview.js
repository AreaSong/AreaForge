async page=>{
  const writes=[];const listener=r=>{if(r.url().includes('/api/')&&!['GET','HEAD','OPTIONS'].includes(r.method()))writes.push({method:r.method(),path:new URL(r.url()).pathname});};page.on('request',listener);
  const select=page.getByRole('combobox',{name:'从阶段模板开始（可选）',exact:true});
  const options=await select.locator('option').evaluateAll(xs=>xs.map(x=>({value:x.value,label:x.textContent})).filter(x=>x.value));
  const seeds=[];
  for(const option of options){await select.selectOption(option.value);seeds.push({...option,name:await page.getByRole('textbox',{name:'阶段名称',exact:true}).inputValue(),goal:await page.getByRole('textbox',{name:'阶段目标',exact:true}).inputValue(),start:await page.getByRole('textbox',{name:'开始日期',exact:true}).inputValue(),end:await page.getByRole('textbox',{name:'结束日期',exact:true}).inputValue()});}
  await page.getByRole('textbox',{name:'阶段名称',exact:true}).fill('本轮可编辑阶段预览');
  await page.getByRole('textbox',{name:'阶段目标',exact:true}).fill('只验证模板作为草稿种子，不提交正式记录。');
  await select.selectOption('');
  const afterCancel=await page.getByRole('textbox',{name:'阶段名称',exact:true}).inputValue();
  await page.reload();await page.getByRole('textbox',{name:'阶段名称',exact:true}).waitFor();
  const restored=await page.getByRole('textbox',{name:'阶段名称',exact:true}).inputValue();
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-acceptance-20261005-2006/stage-preview-mobile.png',fullPage:true});
  page.off('request',listener);
  return {seeds,afterCancel,restored,writes,scope:'template form only; create not submitted'};
}
