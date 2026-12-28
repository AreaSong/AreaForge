import assert from 'node:assert/strict';
import {realpathSync} from 'node:fs';
import {prisma} from '../../../packages/db/src/index';
import {assertIsolatedSubjectMergeDatabase,subjectMergeFixtureMarker} from '../../../scripts/quality/v13-subject-merge-isolation';
import {resetSubjectMergeFixture} from '../../../scripts/quality/v13-subject-merge-runtime-fixture';
const db=await assertIsolatedSubjectMergeDatabase();
assert.equal(db,'areaforge_test_v13subjectmerge_20261005_2006');
const before=await prisma.user.count();
const marker=subjectMergeFixtureMarker(realpathSync(process.cwd()));
try{
  for(const value of ['NULL',"'wrong-repository-marker'"]){
    await prisma.$executeRawUnsafe(`COMMENT ON DATABASE "${db}" IS ${value}`);
    await assert.rejects(resetSubjectMergeFixture(),/explicitly owned disposable database marker/);
    assert.equal(await prisma.user.count(),before);
  }
}finally{
  await prisma.$executeRawUnsafe(`COMMENT ON DATABASE "${db}" IS '${marker}'`);
  assert.equal(await assertIsolatedSubjectMergeDatabase(),db);
  await prisma.$disconnect();
}
console.log(JSON.stringify({checks:2,pass:2,userCountUnchanged:true,markerRestored:true}));
