async page=>{
 const ok=(value,message)=>{if(!value)throw Error(message);};
 const results=[];
 page.on('dialog',async d=>{if(d.type()==='beforeunload')await d.accept();});
 await page.setViewportSize({width:1440,height:900});
 const data=await page.evaluate(async()=>{const r=await fetch('/api/action-center/today');return await r.json();});
 ok(data.today.learningLoop.evidenceCount===2,'今日应为两条有效回执');
 results.push({id:'F5',evidenceCount:data.today.learningLoop.evidenceCount});
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByRole('textbox',{name:'目标考试日',exact:true}).waitFor();
 const date=await page.getByRole('textbox',{name:'目标考试日',exact:true}).inputValue();
 const sidebar=await page.locator('main').first().getByText('2027-12-18',{exact:true}).count();
 ok(date==='2027-12-18'&&sidebar===1,'考试日期显示与输入不一致');results.push({id:'F4',date,sidebar});
 for(const [path,link,titleField,draft] of [
  ['/roadmap/allocation','新建投入：把下一步行动放入长期计划','标题','修复回归任务草稿'],
  ['/knowledge/resources','添加学习资料：上传文件或保存外部资料','标题','修复回归资料草稿'],
 ]){
  await page.goto('http://127.0.0.1:43171'+path);await page.getByRole('link',{name:link,exact:true}).click();
  await page.getByRole('dialog').waitFor();
  if(path.includes('resources'))await page.getByRole('tab',{name:'HTTPS 外链',exact:true}).click();
  await page.getByRole('textbox',{name:titleField,exact:true}).fill(draft);
  await page.getByRole('button',{name:'关闭抽屉',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});
  await page.waitForURL(url=>!url.searchParams.has('create')&&!url.searchParams.has('createMinimum'));
  await page.getByRole('link',{name:link,exact:true}).click();await page.getByRole('dialog').waitFor();
  ok(await page.getByRole('textbox',{name:titleField,exact:true}).inputValue()===draft,'关闭重开必须保留草稿');
  results.push({id:'F3',path,opened:true,reopened:true,draftRetained:true});
  await page.getByRole('button',{name:'关闭抽屉',exact:true}).click();
 }
 await page.goto('http://127.0.0.1:43171/focus');
 await page.getByRole('button',{name:'科学推理 2 自由专注',exact:true}).click();
 await page.getByRole('button',{name:'开始【科学推理】专注',exact:true}).click();
 await page.getByRole('button',{name:'结束并收口 Enter',exact:true}).waitFor();
 return {results,timerStartedAt:new Date().toISOString()};
}
