import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { prisma } from "../../../packages/db/src/index";
const actor = "v13-full-20261006-merge";
try {
  assert.equal((await prisma.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`)[0].name, "areaforge_test_v13journey_20261006_full");
  const workspace = await prisma.examWorkspace.findFirstOrThrow({ where: { userId: actor, stableKey: "duplicate-boundary" } });
  const subjects = await prisma.subject.findMany({ where: { workspaceId: workspace.id, archivedAt: null } });
  assert.equal(subjects.length, 52, "Oversize fixture may only be added after original 52-subject merge has been undone");
  assert.equal(await prisma.subject.count({ where: { workspaceId: workspace.id, stableKey: { startsWith: "oversize-" } } }), 0);
  await prisma.subject.createMany({ data: Array.from({ length: 150 }, (_, index) => ({ workspaceId: workspace.id,
    stableKey: `oversize-${index}`, name: "边界重复科目", color: "#14b8a6", sortOrder: 1000 + index,
  })) });
  const result = { actor, workspaceId: workspace.id, subjects: 202, sources: 201, inputClass: "synthetic boundary fixture; old 52 subjects preserved" };
  writeFileSync("output/playwright/v13-failed-item-fixes-20261006/oversize-fixture.json", JSON.stringify(result, null, 2));
  console.log(result);
} finally { await prisma.$disconnect(); }
