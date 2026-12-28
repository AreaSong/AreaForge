async page=>{
  const results=[];
  for(const [title,content] of [['观察与推断的区别','观察描述可复核的现象；推断需要额外假设并接受反例检验。'],['如何设计可反驳预测','先明确假设成立时预期出现的现象，再列出能够否定假设的观察。']]){
    await page.getByRole('textbox',{name:'卡片标题',exact:true}).fill(title);
    await page.getByRole('textbox',{name:'自己的解释与推导',exact:true}).fill(content);
    const responsePromise=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/notes'));
    await page.locator('form button[type="submit"]').click();
    const response=await responsePromise;const json=await response.json();
    await page.waitForFunction(()=>document.querySelector('#focus-note-title')?.value==='');
    results.push({status:response.status(),id:json.note?.id,title});
  }
  await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-consistency-fixes-20261005/evidence-two-cards.png',fullPage:true});
  return {results,body:await page.locator('main').first().innerText()};
}
