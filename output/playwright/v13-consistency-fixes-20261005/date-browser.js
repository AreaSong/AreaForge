async page=>{
  const base='http://127.0.0.1:43171';
  const out='/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-consistency-fixes-20261005';
  const observed=[];
  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:900});
    await page.goto(base+'/settings/exams');
    const input=await page.getByLabel('目标考试日',{exact:true}).inputValue();
    const examText=await page.locator('#main-content').innerText();
    await page.screenshot({path:out+`/exam-date-${width}.png`,fullPage:true});
    await page.goto(base+'/settings');
    await page.getByText(/目标考日:/).waitFor();
    const settingsDate=await page.getByText(/目标考日:/).innerText();
    const overflow=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
    await page.screenshot({path:out+`/settings-date-${width}.png`,fullPage:true});
    observed.push({width,input,examDateLines:examText.split('\n').filter(x=>x.includes('2027')),settingsDate,overflow});
  }
  return {evidenceClass:'actual browser navigation and persisted-date read; no business mutation',observed};
}
