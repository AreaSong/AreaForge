async page=>{
 await page.setViewportSize({width:320,height:760});
 await page.getByRole('textbox',{name:'工作区名称',exact:true}).fill('空态边界验收');
 await page.getByRole('button',{name:'添加分组',exact:true}).click();await page.getByRole('textbox',{name:'分组名称',exact:true}).fill('唯一分组');
 await page.getByRole('button',{name:'添加科目',exact:true}).click();await page.getByRole('textbox',{name:'科目名称',exact:true}).fill('边界科目');
 await page.getByRole('combobox',{name:'所属分组',exact:true}).selectOption({label:'唯一分组'});
 await page.getByRole('button',{name:'下一步：检查已有数据'}).click();
 await page.getByRole('button',{name:'全新建立，不沿用',exact:true}).click();await page.waitForURL('**/today');
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByRole('button',{name:'归档边界科目',exact:true}).click();
 await page.keyboard.press('Escape');const escapeClosed=await page.getByRole('dialog').count()===0;
 await page.getByRole('button',{name:'归档边界科目',exact:true}).click();
 const refused=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));
 await page.getByRole('button',{name:'确认归档',exact:true}).click();const r=await refused;const error=await r.json();
 await page.getByRole('button',{name:'取消',exact:true}).click();
 await page.getByText('管理分组（1）',{exact:true}).click();await page.getByRole('button',{name:'归档唯一分组',exact:true}).click();
 const archived=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subject-groups/'));
 await page.getByRole('button',{name:'确认归档',exact:true}).click();const g=await archived;
 await page.reload();await page.getByText('管理分组（0）',{exact:true}).waitFor();
 const allGroupsArchived=await page.locator('main').first().innerText();
 await page.goto('http://127.0.0.1:43171/roadmap/reviews/daily');
 await page.getByRole('textbox',{name:'今天实际推进了什么',exact:true}).fill('今天没有学习，仅记录当前空态。');
 await page.getByRole('textbox',{name:'明天应该继续做什么',exact:true}).fill('开始第一个最小学习动作。');
 await page.getByRole('textbox',{name:'即使状态不好，明天也必须完成的一个动作',exact:true}).fill('阅读并解释一个定义。');
 const reviewed=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/daily-reviews'));
 await page.getByRole('button',{name:'完成复盘',exact:true}).click();const review=await reviewed;
 await page.goto('http://127.0.0.1:43171/today');await page.getByRole('heading',{name:'今日',exact:true}).waitFor();
 return {escapeClosed,lastSubjectStatus:r.status(),error,allGroupsArchiveStatus:g.status(),allGroupsArchived,zeroLearningReviewStatus:review.status(),today:await page.locator('main').innerText()};
}
