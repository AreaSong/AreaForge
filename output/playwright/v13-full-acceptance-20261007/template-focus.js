async page=>{await page.goto('http://127.0.0.1:43171/focus');await page.getByRole('heading',{level:1}).waitFor();return{snapshot:await page.locator('main').ariaSnapshot()};}
