import assert from "node:assert/strict";
import test from "node:test";
import { requestApiResult } from "@/lib/api/client";
import { workspaceMutationOutcomeUnknown, workspaceMutationUnknownMessages } from "./workspace-mutation-feedback";

test("丢失回执和服务端异常不能断言未写入；确定拒绝保留原错误", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new TypeError("lost response"); };
    const result = await requestApiResult("/api/exam-workspaces/test/subjects", { method: "POST" });
    assert.equal(workspaceMutationOutcomeUnknown(result), true);
    for (const message of Object.values(workspaceMutationUnknownMessages)) {
      assert.match(message, /未能确认/);
      assert.doesNotMatch(message, /尚未|未写入|请检查名称/);
    }
    for (const status of [200, 201, 500, 502, 503]) assert.equal(workspaceMutationOutcomeUnknown({ status }), true);
    for (const status of [400, 401, 403, 404, 409]) assert.equal(workspaceMutationOutcomeUnknown({ status }), false);
  } finally { globalThis.fetch = originalFetch; }
});
