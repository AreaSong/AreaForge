async page=>{
 const results=[];await page.setViewportSize({width:390,height:950});
 for(const [path,subjectLabel,reviewLabel]of[['/knowledge/cards','筛选卡片科目','筛选卡片复习状态'],['/knowledge/mistakes','筛选错题科目','筛选错题复习状态']]){
  await page.goto('http://127.0.0.1:43171'+path);
  const subject=page.getByRole('combobox',{name:subjectLabel,exact:true}),review=page.getByRole('combobox',{name:reviewLabel,exact:true});await subject.waitFor();
  const id=await subject.locator('option').nth(1).getAttribute('value');
  await subject.selectOption(id);await review.selectOption('due');
  await page.waitForURL(u=>u.searchParams.get('subjectId')===id&&u.searchParams.get('review')==='due');
  await page.reload();await subject.waitFor();
  if(await subject.inputValue()!==id||await review.inputValue()!=='due')throw Error('Shared consumer filter regression: '+path);
  await page.getByRole('button',{name:'清除筛选',exact:true}).first().click();
  await page.waitForURL(u=>!u.searchParams.has('subjectId')&&!u.searchParams.has('review'));
  results.push({path,rapid:true,reload:true,clear:true});
 }
 return{scenario:'shared-filter-consumers',results};
}
