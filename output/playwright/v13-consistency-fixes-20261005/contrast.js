async page=>{
 await page.goto('http://127.0.0.1:43171/settings/learning');
 await page.getByLabel('纯黑高对比',{exact:true}).check();
 await page.getByRole('button',{name:'保存体验设置',exact:true}).click();
 await page.reload();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent?.trim()==='保存体验设置')?.disabled===false);
 const selected=await page.getByLabel('纯黑高对比',{exact:true}).isChecked();
 await page.setViewportSize({width:390,height:844});await page.goto('http://127.0.0.1:43171/settings');
 await page.getByText(/目标考日:/).waitFor();
 const date=await page.getByText(/目标考日:/).innerText();
 const size=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-consistency-fixes-20261005/contrast-settings.png',fullPage:true});
 return {selected,date,size};
}
