"use client";

import { useCallback, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";

type FilterRecord = Record<string, string>;

export function mergeUrlSyncedFilters<Filters extends FilterRecord>(
  current: Filters,
  patch: Partial<Filters>,
): Filters {
  return { ...current, ...patch };
}

/**
 * URL/RSC props 是筛选源事实；本地 state 只覆盖一次导航往返的等待窗口。
 * sourceKey 变化（包括浏览器前进/后退）时，重新吸收 URL 快照。
 */
export function useUrlSyncedFilters<Filters extends FilterRecord>(input: {
  source: Filters;
  sourceKey: string;
  onCommit: (filters: Filters) => void;
}) {
  const [canonical, setCanonical] = useState({ sourceKey: input.sourceKey, filters: input.source });
  if (canonical.sourceKey !== input.sourceKey) {
    setCanonical({ sourceKey: input.sourceKey, filters: input.source });
  }
  const canonicalFilters = canonical.sourceKey === input.sourceKey ? canonical.filters : input.source;
  const [filters, applyOptimisticPatch] = useOptimistic<Filters, Partial<Filters>>(
    canonicalFilters,
    mergeUrlSyncedFilters,
  );
  const [pending, startTransition] = useTransition();
  const latestIntent = useRef(filters);
  useLayoutEffect(() => { latestIntent.current = filters; }, [filters]);

  const commit = useCallback((patch: Partial<Filters>) => {
    // 同一渲染内也可能连续提交；不能等下一次乐观渲染才累积条件。
    const next = mergeUrlSyncedFilters(latestIntent.current, patch);
    latestIntent.current = next;
    startTransition(() => {
      applyOptimisticPatch(patch);
      input.onCommit(next);
    });
  }, [applyOptimisticPatch, input, startTransition]);

  return { filters, commit, pending };
}
