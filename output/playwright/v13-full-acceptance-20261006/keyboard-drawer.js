async page=>{
 const records=[];
 for(const width of [1440,390]) {
  await page.setViewportSize({width,height:900});
  await page.goto('http://127.0.0.1:43171/roadmap/allocation?createMinimum=1');
  const dialog=page.getByRole('dialog');await dialog.waitFor();
  await page.getByRole('textbox',{name:'标题',exact:true}).fill('键盘与返回草稿 '+width);
  await page.keyboard.press('Tab');
  const focusInside=await page.evaluate(()=>Boolean(document.activeElement?.closest('[role="dialog"]')));
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  const closedUrl=page.url();
  await page.goto('http://127.0.0.1:43171/roadmap/allocation?createMinimum=1');await dialog.waitFor();
  const restored=await page.getByRole('textbox',{name:'标题',exact:true}).inputValue();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  await page.getByRole('button',{name:'关闭抽屉',exact:true}).click();await dialog.waitFor({state:'hidden'});
  records.push({width,focusInside,closedUrl,restored,overflow});
 }
 return {records,submitted:false};
}
