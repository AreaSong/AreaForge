const fs=require('fs'),{spawnSync}=require('child_process');
const base=require('../v13-full-acceptance-20261006/environment.cjs');
const adapter=require('../v13-acceptance-20261005-2006/environment.cjs');
const out=__dirname;
function command(args,file,db=base.databases[0],extra={}){
 const c=base.readPrivate();const r=spawnSync('pnpm',args,{cwd:base.root,env:{...adapter.environment(c,db),...(args[0]==="exec" && args[1]==="tsx" ? {TSX_TSCONFIG_PATH:base.root+"/apps/web/tsconfig.json"} : {}),...extra},encoding:'utf8',maxBuffer:96*1024*1024});
 fs.writeFileSync(out+'/'+file,base.safe(r.stdout+r.stderr,c));const result={at:new Date().toISOString(),command:['pnpm',...args].join(' '),exitCode:r.status,log:file,TZ:extra.TZ||process.env.TZ};
 fs.appendFileSync(out+'/commands.jsonl',JSON.stringify(result)+'\n');console.log(result);process.exitCode=r.status??1;return r.status;
}
if(require.main===module)command(process.argv.slice(3),process.argv[2]);
module.exports={...base,out,command};
