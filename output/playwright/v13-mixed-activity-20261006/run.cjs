const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const f=require('../v13-acceptance-20261005-2006/environment.cjs');
const c=f.readPrivate(),mode=process.argv[2];
const commands={seed:['exec','tsx',__dirname+'/runtime.ts','seed'],before:['exec','tsx',__dirname+'/runtime.ts','before'],after:['exec','tsx',__dirname+'/runtime.ts','after'],
 check:['check'],refresh:['dev:test:refresh','--','--slot','1','--note','v1.3 mixed activity statistics 20261006','--json']};
const args=commands[mode]||process.argv.slice(3);
const env={...f.environment(c),TZ:'UTC',TSX_TSCONFIG_PATH:['seed','before','after','extended','post'].includes(mode)?'apps/web/tsconfig.json':undefined};
const r=spawnSync('pnpm',args,{cwd:f.root,env,encoding:'utf8',maxBuffer:64*1024*1024});
fs.appendFileSync(__dirname+'/'+mode+'.log',`\n${new Date().toISOString()} exit=${r.status}\n`+f.redact((r.stdout||'')+(r.stderr||''),c));
console.log(JSON.stringify({mode,exitCode:r.status,log:__dirname+'/'+mode+'.log'}));process.exitCode=r.status??1;
