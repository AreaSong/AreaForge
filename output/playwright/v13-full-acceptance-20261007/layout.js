async page=>{
 const records=[];
 const routes=['/today','/settings/exams','/focus','/roadmap/stages','/roadmap/allocation','/knowledge/cards','/knowledge/resources','/roadmap/reviews/daily'];
 for(const [theme,width,height] of [['standard',1440,900],['standard',390,844],['contrast',320,760]]){
  await page.goto('http://127.0.0.1:43171/settings/learning');
  await page.getByText(theme==='standard'?'标准深色':'纯黑高对比',{exact:true}).click();
  await page.getByRole('button',{name:'保存体验设置',exact:true}).click();
  await page.waitForFunction(theme=>document.documentElement.dataset.afTheme===theme,theme);
  await page.setViewportSize({width,height});
  for(const route of routes){
   await page.goto('http://127.0.0.1:43171'+route);await page.getByRole('heading',{level:1}).first().waitFor();
   const state=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,width:innerWidth,lang:document.documentElement.lang,theme:document.documentElement.dataset.theme||document.documentElement.getAttribute('data-af-theme')}));
   records.push({theme,width,route,...state,overflow:state.scrollWidth>state.width});
   if(route==='/today'||route==='/settings/exams') await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-full-acceptance-20261007/layout-'+theme+'-'+width+'-'+route.replaceAll('/','_')+'.png',fullPage:true});
  }
 }
 await page.goto('http://127.0.0.1:43171/settings/learning');await page.getByText('标准深色',{exact:true}).click();await page.getByRole('button',{name:'保存体验设置',exact:true}).click();
 await page.setViewportSize({width:1440,height:900});await page.goto('http://127.0.0.1:43171/today');
 return {records};
}
