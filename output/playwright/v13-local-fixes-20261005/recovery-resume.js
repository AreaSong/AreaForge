async page=>{
 const ok=(value,message)=>{if(!value)throw Error(message);};
 const id=new URL(page.url()).searchParams.get('resumeSessionId');ok(id,'缺少恢复ID');
 await page.waitForFunction(()=>document.querySelector('#focus-note-title')?.value==='刷新后继续的卡片草稿');
 await page.getByText('错题记录',{exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#focus-mistake-title')?.value==='刷新后继续的错题草稿');
 await page.reload();
 await page.waitForFunction(()=>document.querySelector('#focus-mistake-title')?.value==='刷新后继续的错题草稿');
 await page.getByText('知识卡片',{exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#focus-note-title')?.value==='刷新后继续的卡片草稿');
 await page.goto('http://127.0.0.1:43171/today');await page.goto('http://127.0.0.1:43171/focus');
 await page.waitForFunction(()=>document.querySelector('#focus-note-title')?.value==='刷新后继续的卡片草稿');
 const data=await page.evaluate(async()=>(await(await fetch('/api/action-center/today')).json()).today);
 ok(data.learningLoop.evidenceCount===4,'应为原两条加本次两条有效回执');
 const receipts=await page.getByText('本次已保存证据',{exact:true}).locator('..').innerText();ok(receipts.includes('2 条'),'已保存回执未重读');
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-fixes-20261005/evidence-restored.png',animations:'disabled'});
 await page.getByRole('button',{name:'完成证据接力',exact:true}).click();
 await page.goto('http://127.0.0.1:43171/focus?resumeSessionId='+encodeURIComponent(id));
 await page.getByRole('heading',{name:'今天先学什么？',exact:true}).waitFor();
 return {id:'F1+F5',sessionId:id,refreshRestored:true,noteAndMistakeDraftsRestored:true,reentryRestored:true,receipts:2,todayEvidence:4,explicitCompletionNotReopened:true};
}
