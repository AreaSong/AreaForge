async page=>{
 await page.goto('http://127.0.0.1:43171/today');await page.getByRole('region',{name:'学科投入占比进度条',exact:true}).waitFor();
 const chart=page.getByRole('region',{name:'学科投入占比进度条',exact:true});
 const visual=await chart.evaluate(el=>({text:el.textContent,bars:Array.from(el.querySelectorAll('[title]')).map(x=>({title:x.title,background:getComputedStyle(x).backgroundColor,className:x.className}))}));
 await chart.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-acceptance-20261006/chart-contract.png'});
 return {visual,sourceSubject:'科学推理',expectedMinutes:2};
}
