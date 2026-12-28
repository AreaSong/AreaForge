async page=>{
 const records=[];
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});await page.goto('http://127.0.0.1:43171/today');
  const chart=page.getByRole('region',{name:'学科投入占比进度条',exact:true});await chart.waitFor();
  const state=await chart.evaluate(el=>({text:el.textContent,bars:Array.from(el.querySelectorAll('[title]')).map(x=>({title:x.title,bg:getComputedStyle(x).backgroundColor,className:x.className})),overflow:document.documentElement.scrollWidth>innerWidth}));
  if(!state.text.includes('科学推理')||state.bars[0].bg==='rgba(0, 0, 0, 0)'||state.overflow)throw Error('Chart regression '+JSON.stringify(state));
  await chart.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-repair-20261006/chart-'+width+'.png'});records.push({width,...state});
 }
 return {pass:true,records};
}
