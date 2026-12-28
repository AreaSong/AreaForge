async page=>{
  await page.getByRole('button',{name:'保存本次学习',exact:true}).click();
  const invalid=await page.locator('main').first().innerText();
  await page.getByText('🎯 达成',{exact:true}).click();
  if(await page.getByText('✅ 完成',{exact:true}).count()) await page.getByText('✅ 完成',{exact:true}).click();
  await page.getByRole('textbox',{name:/实际学习内容与产出/}).fill('对照三组观察记录，区分事实描述、归纳假设和可反驳预测。');
  await page.getByRole('textbox',{name:'下一动作',exact:true}).fill('建立两张知识卡片并用反例重新检验结论。');
  await page.reload();
  await page.getByRole('textbox',{name:/实际学习内容与产出/}).waitFor();
  const retained=await page.getByRole('textbox',{name:/实际学习内容与产出/}).inputValue();
  const responsePromise=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('/end'));
  await page.getByRole('button',{name:'保存本次学习',exact:true}).click();const response=await responsePromise;
  return {invalid,retained,status:response.status(),response:await response.json(),body:await page.locator('main').first().innerText()};
}
