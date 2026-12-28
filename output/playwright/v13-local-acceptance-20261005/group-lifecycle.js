async page=>{
  await page.getByRole('button',{name:'归档语言研究',exact:true}).click();
  return {body:await page.locator('body').innerText()};
}
