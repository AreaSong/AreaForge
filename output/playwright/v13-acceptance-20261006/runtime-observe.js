async page=>{
 const errors=[],serverFailures=[],pages=[];
 const err=e=>errors.push(String(e.message));const resp=r=>{if(r.status()>=500)serverFailures.push({path:new URL(r.url()).pathname,status:r.status()});};
 page.on('pageerror',err);page.on('response',resp);
 for(const route of ['/today','/settings/exams','/focus','/roadmap/reviews/daily']){
  const response=await page.goto('http://127.0.0.1:43171'+route);await page.getByRole('heading',{level:1}).first().waitFor();await page.waitForTimeout(1000);
  pages.push({route,status:response.status(),heading:await page.getByRole('heading',{level:1}).first().innerText()});
 }
 page.off('pageerror',err);page.off('response',resp);
 return {pages,errors,serverFailures};
}
