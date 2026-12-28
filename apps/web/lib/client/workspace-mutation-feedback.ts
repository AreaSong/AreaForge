import type { ApiErrorSource } from "./api-errors";

// 只在调用方尚未获得预期成功实体时使用；传输失败不能证明事务没有提交。
export function workspaceMutationOutcomeUnknown(result?: ApiErrorSource): boolean {
  return !result || result.status === 0 || result.status >= 500 || (result.status >= 200 && result.status < 300);
}

export const workspaceMutationUnknownMessages = {
  create: "未能确认保存结果，输入已保留；请先刷新核对是否已创建，再决定是否重新提交。",
  update: "未能确认保存结果，输入已保留；请重新载入最新记录，核对后再保存。",
  merge: "未能确认合并结果，原命令已保留；请从同一入口重试，或刷新核对最近合并记录。",
  undo: "未能确认撤销结果，原命令已保留；请从同一入口重试，或刷新核对最近合并记录。",
} as const;
