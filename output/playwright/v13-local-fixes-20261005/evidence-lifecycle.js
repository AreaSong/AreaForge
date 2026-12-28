async page=>{
 const p=await page.context().newPage();p.setDefaultTimeout(8000);
 const count=async()=>p.evaluate(async()=>(await(await fetch('/api/action-center/today')).json()).today.learningLoop.evidenceCount);
 await p.goto('http://127.0.0.1:43171/knowledge/cards/cmuv5e7mq002o01ntbgwdh8zb');
 await p.getByRole('button',{name:'归档卡片',exact:true}).click();
 await p.getByRole('button',{name:'确认归档',exact:true}).click();await p.getByRole('button',{name:'恢复卡片',exact:true}).waitFor();
 const archived=await count();if(archived!==3)throw Error('归档后应剩三条有效回执');
 await p.getByRole('button',{name:'恢复卡片',exact:true}).click();await p.getByRole('button',{name:'归档卡片',exact:true}).waitFor();
 const restored=await count();if(restored!==4)throw Error('恢复后应回到四条有效回执');
 await p.close();return {id:'F5-lifecycle',archived,restored};
}
