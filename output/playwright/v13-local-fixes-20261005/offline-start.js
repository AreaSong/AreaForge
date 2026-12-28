async page=>{
 const r=await page.goto('http://127.0.0.1:43171/focus?resumeSessionId=cmuv536vw000601nt10g82pq8');
 const html=await r.text();if(html.includes('修复后证据一'))throw Error('其他账户会话泄露');
 await page.getByRole('heading',{name:'今天先学什么？',exact:true}).waitFor();
 await page.goto('http://127.0.0.1:43171/focus');
 await page.getByRole('button',{name:'边界科目 1 自由专注',exact:true}).click();
 await page.context().setOffline(true);
 await page.getByRole('button',{name:'开始【边界科目】专注',exact:true}).click();
 await page.getByRole('button',{name:'结束并收口 Enter',exact:true}).waitFor();
 return {foreignSessionRejected:true,offlineStartedAt:new Date().toISOString(),body:await page.locator('main').innerText()};
}
