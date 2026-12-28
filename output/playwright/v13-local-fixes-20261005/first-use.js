async page=>{
 const ok=(value,message)=>{if(!value)throw Error(message);};
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'添加分组',exact:true}).click();
 await page.getByRole('textbox',{name:'分组名称',exact:true}).fill('校验分组');
 await page.getByRole('button',{name:'添加科目',exact:true}).click();
 await page.getByRole('textbox',{name:'科目名称',exact:true}).fill('长'.repeat(121));
 await page.getByText('第 1 个科目名称不能超过 120 个字符。',{exact:true}).first().waitFor();
 ok(await page.getByRole('button',{name:'下一步：检查已有数据'}).isDisabled(),'越界科目应禁止进入确认');
 ok((await page.getByRole('textbox',{name:'科目名称',exact:true}).inputValue()).length===121,'不应裁剪草稿');
 await page.getByRole('textbox',{name:'科目名称',exact:true}).fill('正常科目');
 await page.getByRole('textbox',{name:'内部标识',exact:true}).first().fill('g'.repeat(81));
 await page.getByText('第 1 个分组内部标识不能超过 80 个字符。',{exact:true}).first().waitFor();
 ok(await page.getByRole('button',{name:'下一步：检查已有数据'}).isDisabled(),'越界分组应禁止进入确认');
 await page.getByRole('textbox',{name:'内部标识',exact:true}).first().fill('valid-group');
 ok(await page.getByRole('button',{name:'下一步：检查已有数据'}).isEnabled(),'改正后应恢复可操作');
 await page.screenshot({path:'/Users/as/Ai-Project/project/AreaForge/output/playwright/v13-local-fixes-20261005/first-use.png',animations:'disabled'});
 return {id:'F6',subjectLengthRejected:true,groupKeyLengthRejected:true,inputPreserved:true,corrected:true};
}
