// 已安装 CLI 的本轮独立会话；凭据与执行源码仅落私有目录，回显统一脱敏。
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {root,privateRoot,readPrivate,redact}=require('../v13-acceptance-20261005-2006/environment.cjs'); const out=__dirname;
const c=readPrivate(),role=process.env.V13_ROLE||'journey',session='v13-mixed-20261006-'+role;
const account=c.accounts.find(a=>a.role===role);
const args=process.argv.slice(2);
let command=args;
if(args[0]==='login'||args[0]==='script') {
  let code=args[0]==='login'?`async page=>{await page.getByLabel('邮箱',{exact:true}).fill(${JSON.stringify(account.email)});await page.getByLabel('密码',{exact:true}).fill(${JSON.stringify(account.password)});await page.getByRole('button',{name:'登录并继续学习'}).click();await page.waitForURL(u=>!u.pathname.startsWith('/login'));return {role:${JSON.stringify(role)},url:page.url(),body:await page.locator('main').first().innerText()};}`:fs.readFileSync(args[1],'utf8');
  if(code.includes('__FIXTURE__'))code=code.replace('__FIXTURE__',fs.readFileSync(out+'/browser-fixture.json','utf8'));
  const file=privateRoot+'/'+session+'.js';
  fs.writeFileSync(file,`async page=>{page.setDefaultTimeout(10000);return await (${code})(page);}`,{mode:0o600});
  command=['run-code','--filename',file];
}
const r=spawnSync('node',['/Users/as/.npm/_npx/31e32ef8478fbf80/node_modules/@playwright/cli/playwright-cli.js','-s='+session,...command],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
const clean=redact((r.stdout||'')+(r.stderr||''),c);
fs.appendFileSync(out+'/browser-actions.log',`\n${new Date().toISOString()} ${role} ${args.join(' ')}\n${clean}`);
console.log(clean);
process.exitCode=r.status??1;
