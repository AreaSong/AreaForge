export interface ReviewFields {
  summary: string;
  lostControl: string;
  keepAction: string;
  tomorrowMinimum: string;
  mood: string;
}

/** 未再编辑的字段采用服务端规范值，提交后的编辑（包括清空）保留。 */
export function reconcileSavedReviewFields(
  current: ReviewFields,
  submitted: ReviewFields,
  saved: ReviewFields,
): ReviewFields {
  const next = { ...saved };
  for (const field of Object.keys(next) as Array<keyof ReviewFields>) {
    if (current[field] !== submitted[field]) next[field] = current[field];
  }
  return next;
}
