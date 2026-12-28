const fs=require('node:fs');const assert=require('node:assert/strict');const crypto=require('node:crypto');const e=require('./run.cjs');
(async()=>{const x=await e.connect(e.readPrivate());try{
 assert.equal((await x.query('SELECT current_database() AS name')).rows[0].name,e.databases[0]);
 const fixtures=[];
 for(const role of ['empty','merge']){
  const actor='v13-20261006-'+role;
  assert.equal((await x.query('SELECT count(*)::int AS n FROM "ExamWorkspace" WHERE "userId"=$1',[actor])).rows[0].n,0);
  const id='v13-repair-'+role+'-legacy';const legacyCode=role==='empty'?'COMPUTER_ORGANIZATION':'OPERATING_SYSTEM';
  await x.query('BEGIN');
  try{
   await x.query('INSERT INTO "Subject" (id,"legacyCode","stableKey",name,color,"sortOrder","updatedAt") VALUES ($1,$3,$1,$2,\'#22c55e\',10,NOW())',[id,'修复验收旧科目 '+role,legacyCode]);
   await x.query('INSERT INTO "AuditEvent" (id,"actorId",action,"entityType","entityId") VALUES ($1,$2,\'SUBJECT_CREATED\',\'Subject\',$3)',[crypto.randomUUID(),actor,id]);
   await x.query('COMMIT');
  }catch(err){await x.query('ROLLBACK');throw err;}
  fixtures.push({role,actor,subjectId:id,legacyCode,startingWorkspaces:0});
 }
 fs.writeFileSync(e.out+'/fixture.json',JSON.stringify({database:e.databases[0],fixtures,evidence:'direct synthetic fixture input only'},null,2));console.log({created:fixtures.length});
}finally{await x.end();}})().catch(err=>{console.error(err.message);process.exitCode=1;});
