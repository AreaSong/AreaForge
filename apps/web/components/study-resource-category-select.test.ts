import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { STUDY_RESOURCE_CATEGORIES } from "@areaforge/core";
import { StudyResourceCategorySelect, RESOURCE_CATEGORY_RESELECT_MESSAGE } from "./study-resource-category-select";

test("未知或空分类保留独立占位项，并关联明确的重选提示", () => {
  for (const value of ["LEGACY", "", "unknown<&>"]) {
    const html = renderToStaticMarkup(createElement(StudyResourceCategorySelect, { value, onChange: () => {} }));
    assert.match(html, /aria-invalid="true"/);
    assert.match(html, /aria-describedby="[^"]+"/);
    assert.match(html, /<option[^>]*disabled=""[^>]*selected=""[^>]*>请选择支持的资料类型/);
    assert.match(html, new RegExp(RESOURCE_CATEGORY_RESELECT_MESSAGE));
    assert.doesNotMatch(html, /<option[^>]*value="TEXTBOOK"[^>]*selected=""/);
  }
});

test("八种合法分类保持原选择，不显示未知值警告", () => {
  for (const value of STUDY_RESOURCE_CATEGORIES) {
    const html = renderToStaticMarkup(createElement(StudyResourceCategorySelect, { value, onChange: () => {} }));
    assert.match(html, new RegExp(`<option[^>]*value="${value}"[^>]*selected=""`));
    assert.doesNotMatch(html, /aria-invalid="|请选择支持的资料类型|role="alert"/);
  }
});
