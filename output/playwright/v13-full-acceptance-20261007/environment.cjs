// 本轮合成资源执行器。provision/runtime 仅在本次精确确认后执行。
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync, spawnSync} = require('node:child_process');
const prior = require('../v13-acceptance-20261005-2006/environment.cjs');
const root = process.cwd(), out = __dirname;
const privateRoot = '/tmp/areaforge-v13-full-acceptance-20261007';
const container = 'areaforge-v13-local-20261005-db';
const databases = ['areaforge_test_v13journey_20261007_full', 'areaforge_test_v13subjectmerge_20261007_full'];
const readPrivate = () => JSON.parse(fs.readFileSync(privateRoot+'/access.json','utf8'));
const safe = (text,c) => prior.redact(text,c).replace(/(af_dev_test_\d=)[^;\s]+/g,'$1[REDACTED]');
function command(c,args,file,db=databases[0],extra={}) {
  const r=spawnSync('pnpm',args,{cwd:root,env:{...prior.environment(c,db),UPLOAD_DIR:privateRoot+'/uploads',...extra},encoding:'utf8',maxBuffer:96*1024*1024});
  fs.writeFileSync(out+'/'+file,safe((r.stdout||'')+(r.stderr||''),c));
  const result={command:['pnpm',...args].join(' '),exitCode:r.status,log:file,at:new Date().toISOString()};
  fs.appendFileSync(out+'/commands.jsonl',JSON.stringify(result)+'\n');console.log(JSON.stringify(result));
  if(r.status!==0) process.exitCode=r.status??1;
  return r.status;
}
async function connect(c,db=databases[0]) {return prior.connect(c,db);}
function psql(db,sql) {return execFileSync('docker',['exec',container,'psql','-U','fixture','-d',db,'-v','ON_ERROR_STOP=1','-Atc',sql],{encoding:'utf8'}).trim();}
async function provision() {
  const files=fs.readdirSync(root+'/prisma/migrations').sort().map(n=>'prisma/migrations/'+n+'/migration.sql').filter(p=>fs.existsSync(root+'/'+p));
  const digest=crypto.createHash('sha256');for(const p of files)digest.update(p).update('\0').update(fs.readFileSync(root+'/'+p)).update('\0');
  if(files.length!==55 || digest.digest('hex')!=='2355f724a2db7c5429fef438fffe87076b42e05441289236fef3d1cbe8bcaa26')throw Error('Approved migration contents changed');
  if(fs.existsSync(privateRoot)) throw Error('Refuse existing private resources');
  const old=prior.readPrivate();prior.environment(old);
  for(const db of databases) if(psql('postgres',`SELECT datname FROM pg_database WHERE datname='${db}'`)) throw Error('Refuse existing database');
  const c={databasePassword:old.databasePassword,sessionSecret:crypto.randomBytes(32).toString('hex'),actionSecret:crypto.randomBytes(32).toString('hex'),accounts:[]};
  for(const role of ['journey','templates','empty','longname','merge']) {
    const password=crypto.randomBytes(20).toString('base64url'),salt=crypto.randomBytes(16),key=crypto.scryptSync(password,salt,64,{N:16384,r:8,p:1});
    c.accounts.push({role,id:'v13-full-20261007-'+role,email:`v13-full-20261007-${role}@example.test`,password,hash:['scrypt',16384,8,1,salt.toString('base64url'),key.toString('base64url')].join('$')});
  }
  fs.mkdirSync(privateRoot,{mode:0o700});fs.mkdirSync(privateRoot+'/uploads',{mode:0o700});fs.writeFileSync(privateRoot+'/access.json',JSON.stringify(c),{mode:0o600});
  for(const [i,db] of databases.entries()) {
    execFileSync('docker',['exec',container,'createdb','-U','fixture',db]);
    if(command(c,['exec','prisma','migrate','deploy'],`migration-${i}.log`,db)) throw Error('Migration failed; preserve scene');
  }
  const marker='areaforge:v13subjectmerge:isolated:'+crypto.createHash('sha256').update(fs.realpathSync(root)).digest('hex');
  psql(databases[1],`COMMENT ON DATABASE ${databases[1]} IS '${marker}'`);
  const x=await connect(c);
  try {
    const counts=(await x.query('SELECT (SELECT count(*) FROM "ExamWorkspace")::int AS workspaces,(SELECT count(*) FROM "Subject")::int AS subjects,(SELECT count(*) FROM "StudyTask")::int AS tasks,(SELECT count(*) FROM "StudySession")::int AS sessions,(SELECT count(*) FROM "StagePlan")::int AS stages')).rows[0];
    if(Object.values(counts).some(n=>n!==0)) throw Error('Not an empty journey database');
    for(const a of c.accounts) await x.query('INSERT INTO "User" (id,email,"passwordHash","updatedAt") VALUES ($1,$2,$3,NOW())',[a.id,a.email,a.hash]);
    fs.writeFileSync(out+'/empty-baseline.json',JSON.stringify({at:new Date().toISOString(),database:databases[0],counts,accounts:c.accounts.map(a=>({id:a.id,scenario:a.role,role:'personal owner'})),migrations:(await x.query('SELECT migration_name,checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name')).rows},null,2));
  } finally {await x.end();}
  console.log(JSON.stringify({provisioned:databases,accounts:5}));
}
async function main() {
 const mode=process.argv[2];if(mode==='provision') return provision();
 const c=mode==='safe-check'?JSON.parse(fs.readFileSync('/tmp/areaforge-v13-full-acceptance-20261006/access.json','utf8')):readPrivate();
 if(mode==='safe-check') return command(c,process.argv.slice(4),process.argv[3],'areaforge_test_v13journey_20261006_full');
 if(mode==='refresh') return command(c,['dev:test:refresh','--','--slot','1','--note','v1.3 full functional acceptance 20261007','--json'],'refresh.log');
 if(mode==='runtime') return command(c,['ops:v13:subject-merge:runtime:selftest'],'merge-runtime.log',databases[1],{AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB:'1',AREAFORGE_V13_SUBJECT_MERGE_DATABASE_NAME:databases[1]});
 if(mode==='pnpm') return command(c,process.argv.slice(4),process.argv[3]);
 if(mode==='query') {const x=await connect(c);try {console.log(JSON.stringify((await x.query(fs.readFileSync(0,'utf8'))).rows,null,2));}finally {await x.end();}return;}
 throw Error('Unknown mode');
}
if(require.main===module) main().catch(e=>{console.error(e.message.replace(/postgres(?:ql)?:\/\/[^\s]+/g,'[REDACTED]'));process.exitCode=1;});
module.exports={root,out,privateRoot,databases,readPrivate,connect,command,safe};
