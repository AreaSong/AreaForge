// CLI 会话驱动。凭据仅写入本次 0600 私有文件，输出前移除凭据。
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { readPrivate, root } = require('../v13-local-acceptance-20261005/environment.cjs');
const out=root+'/output/playwright/v13-local-fixes-20261005';
const config = readPrivate();
const mode = process.argv[2];
const role = process.argv[3] || 'journey';
const account = config.accounts.find(x => x.role === role);
let code;
if (mode === 'login') {
  code = `async (page) => { await page.getByLabel('邮箱', {exact:true}).fill(${JSON.stringify(account.email)}); await page.getByLabel('密码', {exact:true}).fill(${JSON.stringify(account.password)}); await page.getByRole('button', {name:'登录并继续学习'}).click(); await page.waitForURL(url => !url.pathname.startsWith('/login')); return {url:page.url(), account:${JSON.stringify(role)}, body:await page.locator('body').innerText()}; }`;
} else {
  code = fs.readFileSync(process.argv[2], 'utf8');
}
const session=process.env.V13_BROWSER_SESSION||'v13-fixes-current';
if(!/^[a-z0-9-]+$/.test(session)) throw new Error('Invalid local session name');
const filename = '/tmp/areaforge-v13-local-20261005/'+session+'.js';
code=`async page => { page.setDefaultTimeout(8000); return await (${code})(page); }`;
fs.writeFileSync(filename, code, { mode: 0o600 });
const result = spawnSync('node', ['/Users/as/.npm/_npx/31e32ef8478fbf80/node_modules/@playwright/cli/playwright-cli.js','-s='+(process.env.V13_BROWSER_SESSION||'v13-fixes-current'), 'run-code', '--filename', filename], {cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
let clean = (result.stdout || '') + (result.stderr || '');
for (const a of config.accounts) for (const secret of [a.password,a.hash]) clean=clean.replaceAll(secret,'[REDACTED]');
clean=clean.replaceAll(config.databasePassword,'[REDACTED]');
fs.appendFileSync(out+'/browser-actions.log', `\n--- ${new Date().toISOString()} ${mode} ---\n${clean}`);
console.log(clean);
process.exitCode=result.status;
