async page=>{
 const warning='当前资料类型已不受支持，请重新选择；其他输入已保留。';
 const resourceId=new URL(page.url()).pathname.split('/').at(-1);
 const resource=await page.evaluate(async id=>(await(await fetch('/api/study-resources/'+id)).json()).resource,resourceId);
 if(!resource)throw Error('Expected existing resource detail');
 const staging={attachment:{id:'mock-pending-v13-repair',noteId:null,originalName:'合成待处理.pdf',mimeType:'application/pdf',sizeBytes:10,downloadApiPath:'/api/attachments/mock-pending-v13-repair',createdAt:new Date().toISOString()},duplicates:[]};
 let resolutions=[];
 await page.route('**/api/study-resources/uploads/staging',async route=>{
  if(route.request().method()!=='GET')throw Error('Unexpected file upload');
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({items:[staging]})});
 });
 await page.route('**/api/study-resources/uploads/resolve',async route=>{
  const body=route.request().postDataJSON();resolutions.push(body);
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({resource:{...resource,title:'模拟完成的重复项',category:body.category}})});
 });
 await page.evaluate(subjectId=>localStorage.setItem('areaforge.resource.draft.form.v13-20261006-templates',JSON.stringify({version:1,updatedAt:Date.now(),value:{mode:'files',subjectId,category:'LEGACY',tags:'',linkTitle:'',linkUrl:''}})),resource.subjectId);
 await page.goto('http://127.0.0.1:43171/knowledge/resources');await page.getByText(warning,{exact:true}).first().waitFor();
 await page.getByRole('button',{name:'关闭抽屉',exact:true}).click();
 await page.getByRole('button',{name:'继续处理',exact:true}).click();await page.getByRole('heading',{name:'添加资料',exact:true}).waitFor();
 const category=await page.getByRole('combobox',{name:'资料类型',exact:true}).inputValue();
 if(category!=='LEGACY'||resolutions.length)throw Error('Invalid category bypassed recovery');
 const redirectedToReselect=await page.getByText(warning,{exact:true}).first().isVisible();
 await page.getByRole('combobox',{name:'资料类型',exact:true}).selectOption('SUMMARY');
 await page.getByRole('button',{name:'处理重复项',exact:true}).click();await page.getByRole('heading',{name:'处理重复资料',exact:true}).waitFor();
 await page.getByRole('button',{name:'应用全部决策',exact:true}).click();await page.getByRole('heading',{name:'处理重复资料',exact:true}).waitFor({state:'hidden'});
 await page.unroute('**/api/study-resources/uploads/staging');await page.unroute('**/api/study-resources/uploads/resolve');
 if(resolutions.length!==1||resolutions[0].category!=='SUMMARY')throw Error('Reselected category not used');
 await page.goto('http://127.0.0.1:43171/knowledge/resources');await page.getByRole('heading',{name:'资料',exact:true}).waitFor();
 return {pass:true,redirectedToReselect,categoryBefore:category,resolveCalls:resolutions.length,submittedCategory:resolutions[0].category,evidence:'real browser interactions; staging and resolution endpoints mocked; no file/database attachment writes'};
}
