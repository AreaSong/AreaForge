async page=>{
  const writes=[];const listener=r=>{if(r.url().includes('/api/')&&!['GET','HEAD','OPTIONS'].includes(r.method()))writes.push({method:r.method(),path:new URL(r.url()).pathname});};
  page.on('request',listener);
  await page.getByRole('heading',{name:'建立考试工作区',exact:true}).waitFor();
  const next=page.getByRole('button',{name:'下一步：检查已有数据',exact:true});
  const emptyDisabled=await next.isDisabled();
  await page.getByLabel('工作区名称',{exact:true}).fill('本轮仅预览未提交');
  for(let i=0;i<2;i++)await page.getByRole('button',{name:'添加分组',exact:true}).click();
  for(let i=0;i<2;i++)await page.getByLabel('分组名称',{exact:true}).nth(i).fill(['语言研究','科学方法'][i]);
  for(let i=0;i<3;i++)await page.getByRole('button',{name:'添加科目',exact:true}).click();
  for(let i=0;i<3;i++){await page.getByLabel('科目名称',{exact:true}).nth(i).fill(['语言学','科学推理','论证写作'][i]);await page.getByRole('combobox',{name:'所属分组',exact:true}).nth(i).selectOption({label:i?'科学方法':'语言研究'});}
  await page.getByLabel('科目名称',{exact:true}).nth(2).fill('语言学');
  const duplicateDisabled=await next.isDisabled();
  await page.getByLabel('科目名称',{exact:true}).nth(2).fill('长'.repeat(121));
  const longDisabled=await next.isDisabled();
  const longFeedback=(await page.locator('#main-content').innerText()).split('\n').filter(x=>/120|长度|超过/.test(x));
  await page.getByLabel('科目名称',{exact:true}).nth(2).fill('论证方法');
  await page.getByRole('combobox',{name:'所属分组',exact:true}).nth(2).selectOption({label:'语言研究'});
  await page.reload();await page.getByLabel('科目名称',{exact:true}).nth(2).waitFor();
  const restored=await page.getByLabel('科目名称',{exact:true}).evaluateAll(xs=>xs.map(x=>x.value));
  const noTemplates=await page.getByRole('checkbox').evaluateAll(xs=>xs.every(x=>!x.checked));
  await page.getByRole('checkbox',{name:/计算机统考 408/}).check();
  const copied=await page.getByLabel('科目名称',{exact:true}).evaluateAll(xs=>xs.map(x=>x.value));
  await page.getByLabel('科目名称',{exact:true}).nth(3).fill('编辑后的模板科目');
  await page.getByRole('checkbox',{name:/计算机统考 408/}).uncheck();
  const afterCancel=await page.getByLabel('科目名称',{exact:true}).evaluateAll(xs=>xs.map(x=>x.value));
  await page.getByRole('checkbox',{name:/考研公共课/}).check();await page.getByRole('checkbox',{name:/考研公共课/}).uncheck();
  const afterSwitch=await page.getByLabel('科目名称',{exact:true}).count();
  await page.getByRole('button',{name:'下一步：检查已有数据',exact:true}).click();
  await page.getByRole('button',{name:'返回修改',exact:true}).waitFor();
  await page.getByRole('button',{name:'返回修改',exact:true}).click();
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-acceptance-20261005-2006/draft-mobile.png',fullPage:true});
  page.off('request',listener);
  return {scope:'existing synthetic account; local drafts only; not blank-database acceptance',emptyDisabled,duplicateDisabled,longDisabled,longFeedback,restored,noTemplates,copied,afterCancel,afterSwitch,writes};
}
