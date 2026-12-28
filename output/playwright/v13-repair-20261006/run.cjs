const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const base=require('../v13-acceptance-20261006/environment.cjs');
const adapter=require('../v13-acceptance-20261005-2006/environment.cjs');
const out=__dirname;
function command(args,file){
 const c=base.readPrivate();
 const r=spawnSync('pnpm',args,{cwd:base.root,env:adapter.environment(c,base.databases[0]),encoding:'utf8',maxBuffer:100*1024*1024});
 fs.writeFileSync(out+'/'+file,base.safe((r.stdout||'')+(r.stderr||''),c));
 const result={at:new Date().toISOString(),command:['pnpm',...args].join(' '),exitCode:r.status,log:file};
 fs.appendFileSync(out+'/commands.jsonl',JSON.stringify(result)+'\n');console.log(JSON.stringify(result));process.exitCode=r.status??1;
}
if(require.main===module)command(process.argv.slice(3),process.argv[2]);
module.exports={...base,out,command};
