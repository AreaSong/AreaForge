async page=>{
 const p=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/exam-workspaces'));
 await page.getByRole('button',{name:'沿用已有数据并完成',exact:true}).click();const r=await p;const body=await r.json();
 await page.waitForURL('**/today');await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByRole('heading',{name:'考试与科目',exact:true}).waitFor();
 const text=await page.locator('main').first().innerText();await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-acceptance-20261006/legacy-unselected-408-group.png',fullPage:true});
 return {status:r.status(),body,text,has408:text.includes('计算机统考 408')};
}
