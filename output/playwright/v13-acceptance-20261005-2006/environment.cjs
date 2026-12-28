// 本轮验收隔离执行器：provision/runtime 仅在精确资源包获准后执行。
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync, spawnSync} = require('node:child_process');
const root = '/Users/as/Ai-Project/project/AreaForge';
const out = __dirname;
const privateRoot = '/tmp/areaforge-v13-acceptance-20261005-2006';
const container = 'areaforge-v13-local-20261005-db';
const databases = ['areaforge_test_v13journey_20261005_2006', 'areaforge_test_v13subjectmerge_20261005_2006'];
const priorPrivate = '/tmp/areaforge-v13-local-20261005/access.json';
const {Client} = require(require.resolve('pg', {paths:[root+'/packages/db']}));
function readPrivate() {return JSON.parse(fs.readFileSync(privateRoot+'/access.json','utf8'));}
function inspectDatabase() {
  const c=JSON.parse(execFileSync('docker',['inspect',container],{encoding:'utf8'}))[0];
  if(c.Config.Labels['com.areaforge.fixture']!=='v13-local-20261005' || !c.State.Running || !c.Mounts.some(m=>m.Name===container+'-data')) throw Error('Database ownership mismatch');
  return c.NetworkSettings.Ports['5432/tcp'][0].HostPort;
}
function environment(c,database=databases[0]) {
  const port=inspectDatabase();
  const databaseUrl=`postgresql://fixture:${c.databasePassword}@127.0.0.1:${port}/${database}`;
  return {...process.env,CI:'true',NEXT_TELEMETRY_DISABLED:'1',DATABASE_URL:databaseUrl,AREAFORGE_DEV_TEST_DATABASE_URL:databaseUrl,
    AUTH_SESSION_SECRET:c.sessionSecret,AUTH_ACTION_TOKEN_SECRET:c.actionSecret,AUTH_MULTI_USER_ENABLED:'false',AUTH_RBAC_ENABLED:'false',
    AUTH_ADMIN_EMAIL:c.accounts[0].email,AUTH_ADMIN_PASSWORD_HASH:c.accounts[0].hash,
    AI_ENABLED:'false',AI_LOG_PROMPTS:'false',AI_ALLOW_SENSITIVE_CONTEXT:'false',AI_API_KEY:'',AI_BASE_URL:'http://127.0.0.1:1',AI_MODEL:'',AI_CREDENTIALS_ENCRYPTION_KEY:'',AI_PAYLOAD_BINDING_SECRET:'',
    SMTP_HOST:'',SMTP_USER:'',SMTP_PASSWORD:'',SMTP_FROM:'',DATA_LIFECYCLE_ENABLED:'false',DATA_EXPORT_ENABLED:'false',DATA_DELETE_ENABLED:'false',DATA_JOB_WORKER_ENABLED:'false',
    RANKING_ENABLED:'false',SEARCH_INDEX_ENABLED:'false',UPLOAD_DIR:privateRoot+'/uploads'};
}
function redact(text,c) {
  for(const value of [c.databasePassword,c.sessionSecret,c.actionSecret,...c.accounts.flatMap(a=>[a.password,a.hash])]) if(value) text=text.replaceAll(value,'[REDACTED]');
  return text.replace(/postgres(?:ql)?:\/\/[^\s"']+/g,'[REDACTED_DATABASE_URL]');
}
function command(c,args,filename,database=databases[0],extra={}) {
  const r=spawnSync('pnpm',args,{cwd:root,env:{...environment(c,database),...extra},encoding:'utf8',maxBuffer:64*1024*1024});
  fs.writeFileSync(path.join(out,filename),redact((r.stdout||'')+(r.stderr||''),c));
  console.log(JSON.stringify({command:['pnpm',...args].join(' '),exitCode:r.status,log:filename}));
  if(r.status!==0) process.exitCode=r.status??1;
  return r.status;
}
async function connect(c,database=databases[0]) {const x=new Client({connectionString:environment(c,database).DATABASE_URL});await x.connect();return x;}
async function provision() {
  if(fs.existsSync(privateRoot)) throw Error('Refuse to replace existing private resources');
  inspectDatabase();
  for(const d of databases) {
    const present=execFileSync('docker',['exec',container,'psql','-U','fixture','-d','postgres','-Atc',`SELECT datname FROM pg_database WHERE datname='${d}'`],{encoding:'utf8'}).trim();
    if(present) throw Error('Refuse existing database: '+d);
  }
  const old=JSON.parse(fs.readFileSync(priorPrivate,'utf8'));
  const c={databasePassword:old.databasePassword,sessionSecret:crypto.randomBytes(32).toString('hex'),actionSecret:crypto.randomBytes(32).toString('hex'),accounts:[]};
  for(const role of ['journey','templates','empty','longname','merge']) {
    const password=crypto.randomBytes(20).toString('base64url'),salt=crypto.randomBytes(16),key=crypto.scryptSync(password,salt,64,{N:16384,r:8,p:1});
    c.accounts.push({role,id:'v13-2006-'+role,email:`v13-2006-${role}@example.test`,password,hash:['scrypt',16384,8,1,salt.toString('base64url'),key.toString('base64url')].join('$')});
  }
  fs.mkdirSync(privateRoot,{mode:0o700});fs.mkdirSync(privateRoot+'/uploads',{mode:0o700});
  fs.writeFileSync(privateRoot+'/access.json',JSON.stringify(c),{mode:0o600});
  for(const [i,d] of databases.entries()) {
    execFileSync('docker',['exec',container,'createdb','-U','fixture',d]);
    if(command(c,['exec','prisma','migrate','deploy'],`migration-${i}.log`,d)!==0) throw Error('Migration failed; preserve scene');
  }
  const x=await connect(c);
  try {
    const counts=(await x.query('SELECT (SELECT count(*) FROM "ExamWorkspace")::int AS workspaces,(SELECT count(*) FROM "Subject")::int AS subjects,(SELECT count(*) FROM "StudyTask")::int AS tasks,(SELECT count(*) FROM "StudySession")::int AS sessions')).rows[0];
    if(Object.values(counts).some(n=>n!==0)) throw Error('Not an empty journey database');
    for(const a of c.accounts) await x.query('INSERT INTO "User" (id,email,"passwordHash","updatedAt") VALUES ($1,$2,$3,NOW())',[a.id,a.email,a.hash]);
    fs.writeFileSync(out+'/empty-baseline.json',JSON.stringify({counts,accounts:c.accounts.map(a=>({id:a.id,scenario:a.role,role:'personal owner'})),migrations:(await x.query('SELECT migration_name,checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name')).rows},null,2));
  } finally {await x.end();}
  console.log(JSON.stringify({provisioned:databases,accounts:5}));
}
async function main() {
  const mode=process.argv[2];
  if(mode==='provision') return provision();
  const c=readPrivate();
  if(mode==='refresh') return command(c,['dev:test:refresh','--','--slot','1','--note','v1.3 complete acceptance 20261005-2006','--json'],'refresh.log');
  if(mode==='runtime') return command(c,['ops:v13:subject-merge:runtime:selftest'],'merge-runtime.log',databases[1],{AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB:'1'});
  if(mode==='check') return command(c,['check'],'check.log');
  if(mode==='pnpm') return command(c,process.argv.slice(4),process.argv[3]);
  if(mode==='query') {const x=await connect(c);try {console.log(JSON.stringify((await x.query(fs.readFileSync(0,'utf8'))).rows,null,2));}finally {await x.end();}return;}
  throw Error('Unknown mode');
}
if(require.main===module) main().catch(e=>{console.error(e.message.replace(/postgres(?:ql)?:\/\/\S+/g,'[REDACTED_DATABASE_URL]'));process.exitCode=1;});
module.exports={root,out,privateRoot,databases,readPrivate,environment,connect,redact,command};
