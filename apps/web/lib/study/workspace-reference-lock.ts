import type { Prisma } from "@areaforge/db";
import { ApiError } from "@/lib/api/responses";
import { isTransactionWriteConflict } from "./concurrency";

/** 调用方先固定 actor/Workspace，取得屏障后重新读取权限、状态及引用。 */
export async function lockWorkspaceReferenceWrites(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  conflictCode = "WORKSPACE_REVISION_CONFLICT",
): Promise<void> {
  try {
    // 同值 UPDATE 产生新的 MVCC 行版本，不改变业务 revision/updatedAt。
    // Serializable 在 advisory 等待前已取得快照；旧快照必须在这里中止，不能漏读已提交引用。
    await tx.$executeRaw`UPDATE "ExamWorkspace" SET "revision" = "revision" WHERE "id" = ${workspaceId}`;
  } catch (error) {
    if (isTransactionWriteConflict(error)) {
      throw new ApiError(conflictCode, 409, { conflictFields: ["workspaceRevision"], workbench: "/settings/exams" });
    }
    throw error;
  }
}
