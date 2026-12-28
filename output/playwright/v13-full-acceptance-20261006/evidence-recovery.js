async page=>{
 await page.reload();await page.getByRole('heading',{name:'为本次学习留下可复用证据',exact:true}).waitFor();
 const afterReload=await page.locator('main').innerText();
 await page.goto('http://127.0.0.1:43171/today');await page.getByRole('heading',{name:'今日',exact:true}).waitFor();
 await page.goto('http://127.0.0.1:43171/focus');await page.getByRole('heading',{name:'为本次学习留下可复用证据',exact:true}).waitFor();
 const afterReturn=await page.locator('main').innerText();
 return {afterReload,afterReturn,retainedBoth:afterReturn.includes('观察与推断的区别')&&afterReturn.includes('如何设计可反驳预测')};
}
