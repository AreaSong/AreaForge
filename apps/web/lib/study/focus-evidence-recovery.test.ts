import assert from "node:assert/strict";
import test from "node:test";
import type { StudySessionDto } from "@/lib/contracts";
import { loadFocusEvidenceRecovery } from "./focus-evidence-recovery";

test("证据恢复重新读取当前用户的完成会话和现存回执", async () => {
  const calls: unknown[] = [];
  const session = { id: "session", status: "completed", activityMode: "FREE_STUDY" } as StudySessionDto;
  const receipts = [{ evidenceType: "note" as const, evidenceId: "note", label: "当前标题" }];
  const queries = {
    getStudySessionById: async (id: string, actor: string) => { calls.push(["owned-session", id, actor]); return session; },
    listStudySessionEvidenceReceipts: async (id: string, actor: string) => { calls.push(["receipts", id, actor]); return receipts; },
  };
  assert.deepEqual(await loadFocusEvidenceRecovery("actor", "session", queries), { session, receipts });
  assert.deepEqual(calls, [["owned-session", "session", "actor"], ["receipts", "session", "actor"]]);
});

test("不存在或非本工作区的会话、未完成会话与其他活动不进入恢复", async () => {
  for (const session of [null, { id: "s", status: "running", activityMode: "FREE_STUDY" }, { id: "s", status: "completed", activityMode: "RETEST" }]) {
    assert.equal(await loadFocusEvidenceRecovery("actor", "s", {
      getStudySessionById: async () => session as StudySessionDto | null,
      listStudySessionEvidenceReceipts: async () => { throw new Error("must not read receipts"); },
    }), null);
  }
  for (const id of [undefined, "", "local-focus-pending"]) {
    assert.equal(await loadFocusEvidenceRecovery("actor", id, {
      getStudySessionById: async () => { throw new Error("must not query local ID"); },
      listStudySessionEvidenceReceipts: async () => [],
    }), null);
  }
});
