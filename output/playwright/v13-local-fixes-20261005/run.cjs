const fs = require('node:fs');
const { spawnSync, execFileSync } = require('node:child_process');
const { readPrivate, environment, databases, root } = require('../v13-local-acceptance-20261005/environment.cjs');
const out = root + '/output/playwright/v13-local-fixes-20261005';
const config = readPrivate();
const inspect = JSON.parse(execFileSync('docker', ['inspect', config.container], {encoding:'utf8'}))[0];
if (inspect.Config.Labels['com.areaforge.fixture'] !== 'v13-local-20261005' || !inspect.Mounts.some(m=>m.Name===config.volume)) throw Error('Fixture ownership mismatch');
config.port=inspect.NetworkSettings.Ports['5432/tcp'][0].HostPort;
const mode=process.argv[2];
const commands={
  check:['check'],
  refresh:['dev:test:refresh','--','--slot','1','--note','v1.3 seven acceptance fixes 20261005','--json'],
  runtime:['ops:v13:subject-merge:runtime:selftest'],
};
if(!commands[mode]) throw Error('Unknown mode');
const env=environment(config,mode==='runtime'?databases[1]:databases[0]);
if(mode==='runtime') env.AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB='1';
const r=spawnSync('pnpm',commands[mode],{cwd:root,env,encoding:'utf8',maxBuffer:40*1024*1024});
const log=((r.stdout||'')+(r.stderr||'')).replace(/postgres(?:ql)?:\/\/[^\s"']+/g,'[REDACTED_DATABASE_URL]').replaceAll(config.databasePassword,'[REDACTED]');
fs.appendFileSync(out+'/'+mode+'.log',`\n--- ${new Date().toISOString()} ---\n${log}`);
console.log(JSON.stringify({mode,exitCode:r.status,log:out+'/'+mode+'.log'}));
process.exitCode=r.status??1;
