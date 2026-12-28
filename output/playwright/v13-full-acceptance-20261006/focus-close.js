async page=>{
 const before=await page.locator('main').innerText();
 await page.getByRole('button',{name:'暂停 Space',exact:true}).click();
 const paused=await page.locator('main').innerText();
 await page.keyboard.press('Space');
 await page.getByRole('button',{name:'暂停 Space',exact:true}).waitFor();
 await page.reload();await page.getByRole('button',{name:'结束并收口 Enter',exact:true}).waitFor();
 const restored=await page.locator('main').innerText();
 await page.getByRole('button',{name:'结束并收口 Enter',exact:true}).click();
 return {before,paused,restored,snapshot:await page.locator('main').ariaSnapshot()};
}
