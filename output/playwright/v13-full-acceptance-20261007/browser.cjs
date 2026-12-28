// 浏览器凭据仅保留在 0600 私有文件；CLI 回显先脱敏。
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {root,out,privateRoot,readPrivate,safe}=require('./environment.cjs');
const c=readPrivate(),mode=process.argv[2],role=process.argv[3]||'journey';
const session=process.env.V13_BROWSER_SESSION||'v13-full-20261007';
if(!/^[a-z0-9-]+$/.test(session)) throw Error('Bad session');
let code;
if(mode==='login') {
 const a=c.accounts.find(a=>a.role===role);if(!a) throw Error('Unknown scenario');
 code=`async page=>{await page.goto('http://127.0.0.1:43171/login');await page.getByLabel('邮箱').fill(${JSON.stringify(a.email)});await page.getByLabel('密码',{exact:true}).fill(${JSON.stringify(a.password)});await page.getByRole('button',{name:'登录并继续学习',exact:true}).click();await page.waitForURL(u=>!u.pathname.startsWith('/login'));return {url:page.url(),snapshot:await page.locator('body').ariaSnapshot()};}`;
} else code=fs.readFileSync(mode,'utf8');
const f=privateRoot+'/'+session+'.js';
fs.writeFileSync(f,`async page=>{page.setDefaultTimeout(12000);if(!page.__v13Diagnostics){page.__v13Diagnostics={pageErrors:[],consoleErrors:[],requestFailures:[]};page.on("pageerror",e=>page.__v13Diagnostics.pageErrors.push(e.message));page.on("console",m=>{if(m.type()==="error")page.__v13Diagnostics.consoleErrors.push(m.text())});page.on("requestfailed",r=>page.__v13Diagnostics.requestFailures.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText}));}const result=await (${code})(page);return {...result,diagnostics:{pageErrors:page.__v13Diagnostics.pageErrors,consoleErrors:page.__v13Diagnostics.consoleErrors,apiFailures:page.__v13Diagnostics.requestFailures.filter(r=>r.path.startsWith("/api/")),cancelledNavigationCount:page.__v13Diagnostics.requestFailures.filter(r=>!r.path.startsWith("/api/")).length}};}`,{mode:0o600});
const r=spawnSync('node',['/Users/as/.npm/_npx/31e32ef8478fbf80/node_modules/@playwright/cli/playwright-cli.js','-s='+session,'run-code','--filename',f],{cwd:root,encoding:'utf8',maxBuffer:12*1024*1024});
const clean=safe((r.stdout||'')+(r.stderr||''),c);
fs.appendFileSync(out+'/browser-actions.log',`\n--- ${new Date().toISOString()} ${mode} ${role} ---\n${clean}`);
const match=clean.match(/### Result\n([\s\S]*?)\n### Ran/);
if(match) {try {fs.appendFileSync(out+'/browser-results.jsonl',JSON.stringify({at:new Date().toISOString(),scenario:mode,role,result:JSON.parse(match[1])})+'\n');} catch {}}
console.log(match?match[1]:clean);process.exitCode=clean.includes('### Error')?1:r.status;
