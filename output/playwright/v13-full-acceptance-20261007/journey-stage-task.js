async page=>{
 await page.getByRole('textbox',{name:'阶段名称',exact:true}).fill('自定义研究阶段');
 await page.getByRole('textbox',{name:'阶段目标',exact:true}).fill('以知识证据验证语言学与科学推理');
 await page.getByRole('textbox',{name:'结束日期',exact:true}).fill('2026-11-05');
 const stageResponse=page.waitForResponse(r=>r.url().endsWith('/api/stage-plans')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'创建阶段计划',exact:true}).click();const sr=await stageResponse;const stage=await sr.json();
 await page.reload();await page.getByText('自定义研究阶段',{exact:true}).first().waitFor();
 await page.goto('http://127.0.0.1:43171/roadmap/allocation?createMinimum=1');
 await page.getByRole('textbox',{name:'标题',exact:true}).waitFor();
 return {stageStatus:sr.status(),stage,snapshot:await page.getByRole('dialog').ariaSnapshot()};
}
