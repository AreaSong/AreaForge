import assert from "node:assert/strict";
import test from "node:test";
import type { Prisma } from "@areaforge/db";
import { ApiError } from "@/lib/api/responses";
import { lockWorkspaceReferenceWrites } from "./workspace-reference-lock";
import { lockActiveWorkspaceForWrite, lockSelectedMemberWorkspaceForWrite } from "./exam-workspace-service";

test("屏障后工作区变化时拒绝，不向未锁定的新工作区写入", async () => {
  const fixture = { AUTH_MULTI_USER_ENABLED: "false", AUTH_RBAC_ENABLED: "false",
    DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/unused", AUTH_SESSION_SECRET: "fixture-only-session-secret-32-bytes" };
  const before = Object.fromEntries(Object.keys(fixture).map((key) => [key, process.env[key]]));
  Object.assign(process.env, fixture);
  try {
    for (const lock of [lockActiveWorkspaceForWrite, lockSelectedMemberWorkspaceForWrite]) {
      let reads = 0;
      const tx = {
        $queryRaw: async () => [], $executeRaw: async () => 1,
        examWorkspace: { findFirst: async () => ({ id: ++reads === 1 ? "locked" : "other" }) },
      } as unknown as Prisma.TransactionClient;
      await assert.rejects(() => lock(tx, "actor"),
        (error: unknown) => error instanceof ApiError && error.code === "WORKSPACE_REVISION_CONFLICT" && error.status === 409);
      assert.equal(reads, 2);
    }
  } finally {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test("工作区写屏障将 Prisma 和 pg 嵌套事务冲突转换成可恢复冲突", async () => {
  for (const error of [
    { code: "P2034" },
    { code: "P2010", meta: { code: "40001" } },
    { meta: { driverAdapterError: { cause: { originalCode: "40P01" } } } },
  ]) {
    const tx = { $executeRaw: async () => { throw error; } } as unknown as Prisma.TransactionClient;
    await assert.rejects(() => lockWorkspaceReferenceWrites(tx, "workspace", "SUBJECT_MERGE_RETRY_REQUIRED"),
      (failure: unknown) => failure instanceof ApiError && failure.status === 409 && failure.code === "SUBJECT_MERGE_RETRY_REQUIRED");
  }
});

test("工作区写屏障保留未知失败，不把数据库故障伪装成成功或普通冲突", async () => {
  const error = new Error("fixture database unavailable");
  const tx = { $executeRaw: async () => { throw error; } } as unknown as Prisma.TransactionClient;
  await assert.rejects(() => lockWorkspaceReferenceWrites(tx, "workspace"), (failure) => failure === error);
});
