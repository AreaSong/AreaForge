async page=>{
 const readFocus=async()=>{await page.goto('http://127.0.0.1:43171/focus');await page.getByRole('heading',{level:1}).waitFor();return page.locator('main').innerText();};
 const before=await readFocus();if(!before.includes('今日已专注 2m'))throw Error('Fixture focus baseline drift');
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByRole('button',{name:'归档科学推理',exact:true}).click();const p=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));await page.getByRole('button',{name:'确认归档',exact:true}).click();const ar=await p,ab=await ar.json();
 const after=await readFocus();const selectable=await page.getByRole('combobox',{name:'科目',exact:true}).locator('option').allTextContents();
 if(!after.includes('今日已专注 2m')||selectable.includes('科学推理'))throw Error('Archive changed history or selection boundary');
 await page.goto('http://127.0.0.1:43171/today');await page.getByRole('heading',{name:'今日',exact:true}).waitFor();const title=await page.locator('[title^="科学推理: 2分钟"]').getAttribute('title');if(!title)throw Error('Archived history missing from chart');
 const today=await page.locator('main').innerText();await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-failed-item-fixes-20261006/archived-history.png',fullPage:true});
 await page.goto('http://127.0.0.1:43171/settings/exams');await page.getByText(/^已归档科目/).click();const rp=page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().includes('/subjects/'));await page.getByRole('button',{name:'恢复',exact:true}).click();const rr=await rp,rb=await rr.json();
 const restored=await readFocus();if(!restored.includes('今日已专注 2m'))throw Error('Restored history doubled');
 await page.goto('http://127.0.0.1:43171/roadmap');const bar=page.getByTitle(/自定义研究阶段/);await bar.hover();const tooltip=await bar.getAttribute('title');if(!tooltip.includes('10/06 ~ 11/05'))throw Error(tooltip);
 return{before,after,restored,selectable,chartTitle:title,today,archiveLifecycle:ab.lifecycle,restoreLifecycle:rb.lifecycle,tooltip};
}
