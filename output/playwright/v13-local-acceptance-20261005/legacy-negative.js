async page=>{
 return await page.evaluate(async()=>{
  const results=[];
  for(const id of ['cmuuxlctw0000dxrt9eyn8nvt','cmuuxlcu80001dxrta4dvx64b']){const r=await fetch('/api/tasks/'+id);const d=(await r.json()).detail;results.push({case:'readback',status:r.status,id,type:d.task.type,title:d.task.title});}
  for(const type of ['focus','unknown']){const r=await fetch('/api/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idempotencyKey:crypto.randomUUID(),subjectId:'cmuuutgis007801liplnk5gf1',title:'非法类型不应创建',type,estimatedMinutes:10})});results.push({case:'create-'+type,status:r.status,body:await r.json()});}
  const r=await fetch('/api/study-resources/links',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idempotencyKey:crypto.randomUUID(),subjectId:'cmuuutgis007801liplnk5gf1',title:'非法分类不应创建',category:'UNKNOWN',url:'https://example.test/invalid'})});results.push({case:'unknown-resource-category',status:r.status,body:await r.json()});return results;
 });
}
