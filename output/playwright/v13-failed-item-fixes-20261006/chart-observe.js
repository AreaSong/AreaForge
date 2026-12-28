async page=>({body:await page.locator('main').innerText(),chartLabels:await page.locator('main [title]').evaluateAll(ns=>ns.map(n=>n.title))})
