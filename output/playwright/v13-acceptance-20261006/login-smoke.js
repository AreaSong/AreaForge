async page => {
  const results=[];
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]) {
    await page.setViewportSize(viewport);
    await page.getByRole('button',{name:'登录并继续学习',exact:true}).waitFor();
    await page.getByRole('button',{name:'登录并继续学习',exact:true}).click();
    const email=page.getByRole('textbox',{name:'邮箱',exact:true});
    const required=await email.evaluate(el=>({valid:el.validity.valid,required:el.required}));
    await email.fill('invalid-email');
    await page.getByRole('button',{name:'登录并继续学习',exact:true}).click();
    const invalid=await email.evaluate(el=>({valid:el.validity.valid,typeMismatch:el.validity.typeMismatch}));
    await email.fill('');
    const layout=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
    results.push({viewport,required,invalid,layout,url:page.url()});
  }
  return results;
}
