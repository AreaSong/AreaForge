"use client";

import { useId } from "react";
import { isStudyResourceCategory, STUDY_RESOURCE_CATEGORY_OPTIONS } from "@areaforge/core";
import { Select } from "@/components/ui/field";

export const RESOURCE_CATEGORY_RESELECT_MESSAGE = "当前资料类型已不受支持，请重新选择；其他输入已保留。";

export function StudyResourceCategorySelect(props: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const errorId = useId();
  const valid = isStudyResourceCategory(props.value);
  return (
    <>
      <Select
        disabled={props.disabled}
        className={props.className}
        value={props.value}
        aria-label="资料类型"
        aria-invalid={!valid || undefined}
        aria-describedby={!valid ? errorId : undefined}
        onChange={(event) => props.onChange(event.target.value)}
      >
        {!valid ? <option value={props.value} disabled>请选择支持的资料类型</option> : null}
        {STUDY_RESOURCE_CATEGORY_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </Select>
      {!valid ? <span id={errorId} role="alert" className="mt-2 block text-sm text-amber-200">{RESOURCE_CATEGORY_RESELECT_MESSAGE}</span> : null}
    </>
  );
}
