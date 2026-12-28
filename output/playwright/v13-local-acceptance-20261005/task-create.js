async (page) => {
  await page.getByRole('textbox',{name:'标题',exact:true}).fill('从证据区分观察与推断');
  await page.getByRole('combobox',{name:'科目',exact:true}).selectOption({label:'科学推理'});
  await page.getByRole('combobox',{name:'任务类型',exact:true}).selectOption('study');
  await page.getByRole('spinbutton',{name:'预计分钟',exact:true}).fill('25');
  await page.getByRole('checkbox',{name:'自定义研究阶段',exact:true}).check();
  const responsePromise=page.waitForResponse(r=>r.url().endsWith('/api/tasks')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'新建任务',exact:true}).click();
  const response=await responsePromise;
  await page.waitForURL('**/roadmap/allocation/tasks/**');
  await page.getByRole('heading',{name:'从证据区分观察与推断'}).waitFor();
  return {status:response.status(),url:page.url(),body:await page.locator('main').innerText()};
}
