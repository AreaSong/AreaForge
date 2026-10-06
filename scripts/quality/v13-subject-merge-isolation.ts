import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { prisma } from "../../packages/db/src/index";

export function subjectMergeFixtureMarker(repository: string): string {
  return `areaforge:v13subjectmerge:isolated:${createHash("sha256").update(repository).digest("hex")}`;
}

export function validateSubjectMergeDatabaseEnvironment(env: NodeJS.ProcessEnv): string {
  if (env.AREAFORGE_V13_SUBJECT_MERGE_ISOLATED_DB !== "1") throw new Error("v1.3 subject merge requires explicit isolated DB approval");
  let url: URL;
  try { url = new URL(env.DATABASE_URL ?? ""); } catch { throw new Error("v1.3 subject merge requires a local database URL"); }
  const name = env.AREAFORGE_V13_SUBJECT_MERGE_DATABASE_NAME ?? "";
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
    || url.search || url.hash || !/^areaforge_(?:test_)?v13subjectmerge_[a-z0-9_]+$/.test(name)
    || decodeURIComponent(url.pathname.slice(1)) !== name) throw new Error("v1.3 subject merge database scope mismatch");
  return name;
}

export async function assertIsolatedSubjectMergeDatabase(): Promise<string> {
  const expected = validateSubjectMergeDatabaseEnvironment(process.env);
  const rows = await prisma.$queryRaw<Array<{ name: string; marker: string | null }>>`
    SELECT datname AS name, shobj_description(oid, 'pg_database') AS marker FROM pg_database WHERE datname=current_database()
  `;
  if (rows[0]?.name !== expected || rows[0]?.marker !== subjectMergeFixtureMarker(realpathSync(process.cwd()))) {
    throw new Error("v1.3 subject merge requires an explicitly owned disposable database marker");
  }
  return expected;
}
