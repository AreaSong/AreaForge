async page=>({url:page.url(),snapshot:await page.locator('main').first().ariaSnapshot()})
