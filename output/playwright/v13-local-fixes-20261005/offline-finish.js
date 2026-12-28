async page=>{
 const elapsed=await page.getByText(/^\d\d:\d\d:\d\d$/).first().innerText();
 const [h,m,s]=elapsed.split(':').map(Number);if(h*3600+m*60+s<60)throw Error('尚未实际计时一分钟');
 await page.getByRole('button',{name:'结束并收口 Enter',exact:true}).click();await page.getByRole('button',{name:'确认结束',exact:true}).click();
 await page.getByText('🎯 达成',{exact:true}).click();
 await page.getByRole('textbox',{name:/实际学习内容与产出/}).fill('离线整理了定义和一个可复核例子。');
 await page.getByRole('textbox',{name:'下一动作',exact:true}).fill('联网后核对证据草稿恢复。');
 await page.getByRole('button',{name:'保存本次学习',exact:true}).click();
 await page.getByText(/收口内容已保存在本机/).waitFor();
 await page.context().setOffline(false);
 await page.getByRole('textbox',{name:'卡片标题',exact:true}).waitFor({timeout:15000});
 await page.getByRole('textbox',{name:'卡片标题',exact:true}).fill('完整离线收口后恢复的草稿');
 await page.reload();
 await page.waitForFunction(()=>document.querySelector('#focus-note-title')?.value==='完整离线收口后恢复的草稿');
 const sessionId=new URL(page.url()).searchParams.get('resumeSessionId');if(!sessionId||sessionId.startsWith('local-focus-'))throw Error('未绑定真实会话');
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-fixes-20261005/offline-recovered.png',animations:'disabled'});
 await page.getByRole('button',{name:'暂不沉淀，完成收口',exact:true}).click();
 await page.goto('http://127.0.0.1:43171/focus');await page.getByRole('heading',{name:'今天先学什么？',exact:true}).waitFor();
 return {id:'F1-offline',elapsed,sessionId,startClosingCompletedSequence:true,onlineEvidenceRecovered:true,refreshDraftRecovered:true,explicitFinishNotReopened:true};
}
