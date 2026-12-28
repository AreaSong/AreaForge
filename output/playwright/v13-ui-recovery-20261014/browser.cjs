const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {privateRoot}=require('./environment.cjs');
const secret=JSON.parse(fs.readFileSync(privateRoot+'/session.json','utf8'));
const mode=process.argv[2];
const code=mode==='session'
  ? `async page=>{await page.context().addCookies([{name:'af_dev_test_1',value:${JSON.stringify(secret.token)},url:'http://127.0.0.1:43171',httpOnly:true,sameSite:'Lax',expires:${Date.parse(secret.expires)/1000}}]);await page.goto('http://127.0.0.1:43171/roadmap/reviews/daily');return {url:page.url(),snapshot:await page.locator('body').ariaSnapshot()};}`
  : mode==='result' ? 'async page=>page.__recoveryResult' : fs.readFileSync(mode,'utf8');
const file=privateRoot+'/browser-code.js';
fs.writeFileSync(file,`async page=>{page.setDefaultTimeout(15000);${mode==='result'?'':"page.removeAllListeners('dialog');page.on('dialog',d=>d.accept().catch(()=>{}));page.__recoveryResult={status:'running'};"}try{const result=await (${code})(page);page.__recoveryResult=result;return result;}catch(e){page.__recoveryResult={error:e.message};throw e;}}`,{mode:0o600});
const r=spawnSync('node',['/Users/as/.npm/_npx/31e32ef8478fbf80/node_modules/@playwright/cli/playwright-cli.js','-s=v13-recovery-20261014','run-code','--filename',file],{encoding:'utf8',maxBuffer:8*1024*1024});
const clean=(r.stdout+r.stderr).replaceAll(secret.token,'[REDACTED]');
fs.appendFileSync(__dirname+'/browser.log','\n'+mode+'\n'+clean);
const result=clean.match(/### Result\n([\s\S]*?)\n### Ran/);
if(result)fs.appendFileSync(__dirname+'/results.jsonl',JSON.stringify({mode,result:JSON.parse(result[1])})+'\n');
console.log(result?result[1]:clean);process.exitCode=clean.includes('### Error')?1:r.status;
