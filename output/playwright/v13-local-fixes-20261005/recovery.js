async page=>{
 const ok=(value,message)=>{if(!value)throw Error(message);};
 const count=async()=>page.evaluate(async()=>(await(await fetch('/api/action-center/today')).json()).today.learningLoop.evidenceCount);
 const before=await count();
 await page.getByRole('button',{name:'结束并收口 Enter',exact:true}).click();await page.getByRole('button',{name:'确认结束',exact:true}).click();
 await page.getByText('🎯 达成',{exact:true}).click();
 await page.getByRole('textbox',{name:/实际学习内容与产出/}).fill('复核两种证据恢复方式，保留可检查的推断步骤。');
 await page.getByRole('textbox',{name:'下一动作',exact:true}).fill('继续记录知识卡片并核对反例。');
 const ended=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/end'));
 await page.getByRole('button',{name:'保存本次学习',exact:true}).click();const completed=(await(await ended).json()).session;
 ok(completed.status==='completed'&&completed.effectiveMinutes>=1,'必须实际计时后完成');
 for(const title of ['修复后证据一','修复后证据二']){
  await page.getByRole('textbox',{name:'卡片标题',exact:true}).fill(title);
  await page.getByRole('textbox',{name:'自己的解释与推导',exact:true}).fill('用可复核的条件区分事实、假设和结论。');
  await page.getByRole('button',{name:'保存卡片并关联本次学习',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#focus-note-title')?.value==='');
 }
 await page.getByRole('textbox',{name:'卡片标题',exact:true}).fill('刷新后继续的卡片草稿');
 await page.getByText('错题记录',{exact:true}).click();
 await page.getByRole('textbox',{name:'错题标题',exact:true}).fill('刷新后继续的错题草稿');
 await page.reload();await page.getByRole('textbox',{name:'错题标题',exact:true}).waitFor();
 ok(await page.getByRole('textbox',{name:'错题标题',exact:true}).inputValue()==='刷新后继续的错题草稿','错题标签和草稿未恢复');
 ok(new URL(page.url()).searchParams.get('resumeSessionId')===completed.id,'恢复地址未绑定已完成会话');
 await page.getByText('知识卡片',{exact:true}).click();
 ok(await page.getByRole('textbox',{name:'卡片标题',exact:true}).inputValue()==='刷新后继续的卡片草稿','卡片草稿未恢复');
 await page.goto('http://127.0.0.1:43171/today');await page.goto('http://127.0.0.1:43171/focus');
 await page.getByRole('textbox',{name:'卡片标题',exact:true}).waitFor();
 ok(await page.getByRole('textbox',{name:'卡片标题',exact:true}).inputValue()==='刷新后继续的卡片草稿','离开重入未恢复');
 const after=await count();ok(after===before+2,'今日必须逐条计入同一会话的两张卡片');
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-fixes-20261005/evidence-restored.png',animations:'disabled'});
 await page.getByRole('button',{name:'完成证据接力',exact:true}).click();
 await page.goto('http://127.0.0.1:43171/focus?resumeSessionId='+encodeURIComponent(completed.id));
 await page.getByRole('heading',{name:'今天先学什么？',exact:true}).waitFor();
 return {id:'F1+F5',sessionId:completed.id,effectiveMinutes:completed.effectiveMinutes,refreshed:true,reentered:true,noteAndMistakeDraftsRestored:true,explicitFinishNotReopened:true,before,after};
}
