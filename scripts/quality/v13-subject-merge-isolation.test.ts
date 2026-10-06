import assert from "node:assert/strict";
import test from "node:test";
import { validateSubjectMergeDatabaseEnvironment } from "./v13-subject-merge-isolation";

test("合并专项只接受显式、精确绑定的本地专属库，拒绝远程/别名/参数绕过", () => {
  const name = "areaforge_test_v13subjectmerge_unit";
  const env = { AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB: "1", AREAFORGE_V13_SUBJECT_MERGE_DATABASE_NAME: name, DATABASE_URL: `postgresql://fixture@127.0.0.1:5432/${name}` };
  assert.equal(validateSubjectMergeDatabaseEnvironment(env), name);
  for (const patch of [
    { AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB: "0" }, { AREAFORGE_V13_SUBJECT_MERGE_DATABASE_NAME: "" },
    { DATABASE_URL: `postgresql://fixture@example.com/${name}` }, { DATABASE_URL: "postgresql://fixture@localhost/areaforge" },
    { DATABASE_URL: `${env.DATABASE_URL}?schema=public` }, { DATABASE_URL: `${env.DATABASE_URL}#suffix` },
    { DATABASE_URL: `postgresql://fixture@localhost/not_${name}`, AREAFORGE_V13_SUBJECT_MERGE_DATABASE_NAME: `not_${name}` },
  ]) assert.throws(() => validateSubjectMergeDatabaseEnvironment({ ...env, ...patch }));
});
