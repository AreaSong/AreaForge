const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const fixture=require('../v13-acceptance-20261005-2006/environment.cjs');
const c=fixture.readPrivate(),mode=process.argv[2];
const commands={
  before:['exec','tsx','output/playwright/v13-consistency-fixes-20261005/regressions.ts'],
  after:['exec','tsx','output/playwright/v13-consistency-fixes-20261005/regressions.ts'],
  runtime:['ops:v13:subject-merge:runtime:selftest'],
  refresh:['dev:test:refresh','--','--slot','1','--note','v1.3 consistency fixes 20261005','--json'],
  check:['check'],
};
const args=commands[mode]||process.argv.slice(3);
const env={...fixture.environment(c,['before','after','runtime','guard','legacy'].includes(mode)?fixture.databases[1]:fixture.databases[0]),
  TSX_TSCONFIG_PATH:['before','after','guard','legacy','browser-fixture'].includes(mode)?'apps/web/tsconfig.json':undefined,AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB:'1',
  AREAFORGE_V13_SUBJECT_MERGE_DATABASE_NAME:fixture.databases[1],V13_REGRESSION_PHASE:mode};
const r=spawnSync('pnpm',args,{cwd:fixture.root,env,encoding:'utf8',maxBuffer:64*1024*1024});
fs.appendFileSync(__dirname+'/'+mode+'.log',`\n${new Date().toISOString()} exit=${r.status}\n`+fixture.redact((r.stdout||'')+(r.stderr||''),c));
console.log(JSON.stringify({mode,exitCode:r.status,log:__dirname+'/'+mode+'.log'}));process.exitCode=r.status??1;
