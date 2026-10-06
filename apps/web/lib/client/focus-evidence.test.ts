import assert from "node:assert/strict";
import test from "node:test";
import { archiveFocusEvidence, confirmPendingFocusEvidence, isFocusEvidenceFlowOpen, markFocusEvidencePending, migrateFocusEvidenceFlow, readFocusEvidenceType, rememberFocusEvidenceType, setFocusEvidenceFlowOpen } from "./focus-evidence";
import { createMemoryStoragePort } from "./storage-port";

test("旧证据标记兼容、标签按用户与会话保存，显式完成后不再恢复", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
  const storage = createMemoryStoragePort([["areaforge.focus.evidence-flow.v1.actor.session", "open"]]);
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: storage } });
  try {
    assert.equal(readFocusEvidenceType("actor", "session"), "note");
    for (const type of ["mistake", "retest", "note"] as const) {
      rememberFocusEvidenceType("actor", "session", type);
      assert.equal(readFocusEvidenceType("actor", "session"), type);
    }
    assert.equal(isFocusEvidenceFlowOpen("other", "session"), false);
    assert.equal(isFocusEvidenceFlowOpen("actor", "other"), false);
    setFocusEvidenceFlowOpen("actor", "session", false);
    rememberFocusEvidenceType("actor", "session", "mistake");
    assert.equal(isFocusEvidenceFlowOpen("actor", "session"), false);
    // start 的 running 回执只转移意图；必须等 completed 回执才开放证据。
    markFocusEvidencePending("actor", "local-focus-first");
    migrateFocusEvidenceFlow("actor", "local-focus-first", "server-first");
    assert.equal(isFocusEvidenceFlowOpen("actor", "server-first"), false);
    assert.equal(confirmPendingFocusEvidence("actor", "server-first", false), true);
    assert.equal(isFocusEvidenceFlowOpen("actor", "local-focus-first"), false);
    markFocusEvidencePending("actor", "low-session");
    assert.equal(confirmPendingFocusEvidence("actor", "low-session", true), false);
    storage.getItem = () => { throw new Error("storage blocked"); };
    storage.setItem = () => { throw new Error("quota exceeded"); };
    assert.equal(readFocusEvidenceType("actor", "session"), null);
    assert.doesNotThrow(() => setFocusEvidenceFlowOpen("actor", "session", true));
  } finally {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("证据归档读取并使用真实版本，且成功响应必须确认归档", async () => {
  for (const evidenceType of ["note", "mistake"] as const) {
    const calls: unknown[] = [];
    const source = { id: "source", revision: 8, updatedAt: "2026-01-01T00:00:00.000Z" };
    const read = async () => ({ ok: true, body: { [evidenceType]: source } });
    const archive = async (id: string, input: unknown) => { calls.push([id, input]); return { ok: true, body: { [evidenceType]: { ...source, archivedAt: "2026-10-04T00:00:00.000Z" } } }; };
    const api = { getNote: read, getMistake: read, archiveNote: archive, archiveMistake: archive } as unknown as Parameters<typeof archiveFocusEvidence>[1];
    await archiveFocusEvidence({ evidenceType, evidenceId: source.id, label: "证据" }, api);
    assert.deepEqual(calls, [[source.id, evidenceType === "note" ? { expectedRevision: 8 } : { expectedUpdatedAt: source.updatedAt }]]);
  }
});

test("读取失败不发归档；冲突、网络异常和空回执均不得假成功", async () => {
  for (const evidenceType of ["note", "mistake"] as const) {
    for (const failure of ["read", "conflict", "empty", "network"]) {
      let calls = 0;
      const read = async () => ({ ok: failure !== "read", body: { [evidenceType]: { id: "source", revision: 9, updatedAt: "2026-01-01T00:00:00.000Z" } } });
      const archive = async () => { calls++; if (failure === "network") throw new Error("network"); return { ok: failure !== "conflict", body: null }; };
      const api = { getNote: read, getMistake: read, archiveNote: archive, archiveMistake: archive } as unknown as Parameters<typeof archiveFocusEvidence>[1];
      await assert.rejects(archiveFocusEvidence({ evidenceType, evidenceId: "source", label: "证据" }, api));
      assert.equal(calls, failure === "read" ? 0 : 1);
    }
  }
  await assert.rejects(archiveFocusEvidence({ evidenceType: "retest", evidenceId: "id", label: "复测" }));
});
