import assert from "node:assert/strict";
import test from "node:test";
import { reconcileSavedReviewFields, type ReviewFields } from "./review-form-state";

const submitted: ReviewFields = {
  summary: "  已提交的判断  ", lostControl: "偏差", keepAction: "练习",
  tomorrowMinimum: "核对案例", mood: "平静",
};
const saved: ReviewFields = { ...submitted, summary: "已提交的判断" };

test("没有后续输入时采用服务端规范值，不改写提交快照", () => {
  const before = structuredClone(submitted);
  assert.deepEqual(reconcileSavedReviewFields(submitted, submitted, saved), saved);
  assert.deepEqual(submitted, before);
});

for (const field of Object.keys(submitted) as Array<keyof ReviewFields>) {
  test(`延迟成功回执保留 ${field} 的新输入，其他字段采用服务端值`, () => {
    const current = { ...submitted, [field]: "等待期间的新判断" };
    assert.deepEqual(reconcileSavedReviewFields(current, submitted, saved), {
      ...saved, [field]: "等待期间的新判断",
    });
    assert.equal(current[field], "等待期间的新判断");
  });
}

test("等待期间清空多个字段不能被旧回执填回", () => {
  const current = { ...submitted, lostControl: "", mood: "" };
  assert.deepEqual(reconcileSavedReviewFields(current, submitted, saved), {
    ...saved, lostControl: "", mood: "",
  });
});

test("再次提交保留的新输入后，只有本次提交以后的编辑继续作为草稿", () => {
  const next = { ...saved, summary: "第二次提交", tomorrowMinimum: "第二个行动" };
  const current = { ...next, keepAction: "第三次编辑" };
  const result = reconcileSavedReviewFields(current, next, next);
  assert.deepEqual(result, { ...next, keepAction: "第三次编辑" });
  assert.deepEqual(reconcileSavedReviewFields(result, result, result), result);
});
