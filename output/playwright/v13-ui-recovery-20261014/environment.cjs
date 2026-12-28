const fs = require('node:fs');
const crypto = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const root = process.cwd();
const privateRoot = '/tmp/areaforge-v13-ui-recovery-20261014';
const database = 'areaforge_test_v13journey_20261007_full';
const userId = 'v13-full-20261007-journey';
const inspect = name => JSON.parse(execFileSync('docker', ['inspect', name], {encoding:'utf8'}))[0];
function environment() {
  const web = inspect('areaforge-dev-test-1'), db = inspect('areaforge-v13-local-20261005-db');
  if (web.Config.Labels['com.areaforge.dev-test.slot'] !== '1' || db.Config.Labels['com.areaforge.fixture'] !== 'v13-local-20261005') throw Error('Fixture ownership mismatch');
  const env = Object.fromEntries(web.Config.Env.map(v => [v.slice(0,v.indexOf('=')),v.slice(v.indexOf('=')+1)]));
  const url = new URL(env.DATABASE_URL);
  if (url.pathname !== '/'+database || env.AUTH_MULTI_USER_ENABLED !== 'false' || env.AI_ENABLED !== 'false' || env.SMTP_HOST) throw Error('Fixture scope mismatch');
  url.hostname = '127.0.0.1';
  if (url.port !== db.NetworkSettings.Ports['5432/tcp'][0].HostPort) throw Error('Fixture database port mismatch');
  const runtime = Object.fromEntries(Object.entries(env).filter(([key])=>/^(AUTH_|AI_|DATA_|RANKING_|SEARCH_|SMTP_)/.test(key)));
  return {...process.env, ...runtime, DATABASE_URL:url.href, AREAFORGE_DEV_TEST_DATABASE_URL:url.href, CI:'true', NEXT_TELEMETRY_DISABLED:'1', AI_ENABLED:'false'};
}
async function connect() {
  const {Client} = require(require.resolve('pg',{paths:[root+'/packages/db']}));
  const x = new Client({connectionString:environment().DATABASE_URL}); await x.connect(); return x;
}
async function preflight(x) {
  const users = (await x.query('SELECT id,email,status,"authRevision" FROM "User" ORDER BY id')).rows;
  if (users.length !== 5 || users.some(u=>!u.id.startsWith('v13-full-20261007-') || !u.email.endsWith('@example.test'))) throw Error('Not the expected synthetic users');
  const migrations = (await x.query('SELECT migration_name,checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL')).rows;
  const files = fs.readdirSync('prisma/migrations').filter(n=>fs.existsSync('prisma/migrations/'+n+'/migration.sql'));
  if (migrations.length !== files.length) throw Error('Migration count mismatch');
  for(const m of migrations) if(crypto.createHash('sha256').update(fs.readFileSync('prisma/migrations/'+m.migration_name+'/migration.sql')).digest('hex')!==m.checksum) throw Error('Migration content mismatch');
  const user = users.find(u=>u.id===userId); if(user.status!=='ACTIVE') throw Error('Inactive fixture user');
  return {user,migrations:migrations.length};
}
async function main() {
  const mode = process.argv[2];
  if (mode === 'refresh') {
    const r=spawnSync('pnpm',['dev:test:refresh','--','--slot','1','--note','v1.3 UI recovery 20261014','--json'],{env:environment(),encoding:'utf8',maxBuffer:64*1024*1024});
    if(r.error) throw r.error;
    fs.writeFileSync(__dirname+'/refresh.log',(r.stdout+r.stderr).replace(/postgres(?:ql)?:\/\/[^\s]+/g,'[REDACTED]'));
    console.log({mode,exit:r.status});process.exitCode=r.status;return;
  }
  const x=await connect();
  try {
    const scope=await preflight(x);
    if(mode==='preflight') { console.log({database,userId,migrations:scope.migrations,syntheticUsers:5,sessionWrite:false});return; }
    if(mode!=='session') throw Error('Unsupported mode');
    // 仅在本次会话明确批准后执行；不更改账号、口令或权限。
    fs.mkdirSync(privateRoot,{mode:0o700});
    const token=crypto.randomBytes(32).toString('base64url');
    const hash=crypto.createHmac('sha256',environment().AUTH_SESSION_SECRET).update(token).digest('hex');
    const id='v13-ui-recovery-'+crypto.randomUUID();
    const expires=new Date(Date.now()+2*60*60*1000);
    await x.query('INSERT INTO "AuthSession" (id,"userId","tokenHash","authRevision","expiresAt","reauthenticatedAt","lastSeenAt","deviceLabel") VALUES ($1,$2,$3,$4,$5,NOW(),NOW(),$6)',[id,userId,hash,scope.user.authRevision,expires,'V13_UI_RECOVERY_FIXTURE']);
    fs.writeFileSync(privateRoot+'/session.json',JSON.stringify({token,expires:expires.toISOString(),id}),{mode:0o600});
    console.log({database,userId,sessionId:id,expires:expires.toISOString()});
  } finally {await x.end();}
}
if(require.main===module) main().catch(e=>{console.error(e.message.replace(/postgres(?:ql)?:\/\/[^\s]+/g,'[REDACTED]'));process.exitCode=1;});
module.exports={environment,connect,privateRoot};
