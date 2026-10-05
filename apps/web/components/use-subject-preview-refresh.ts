"use client";

import { useRef, useState, useTransition } from "react";
import type { SubjectDuplicateSetDto, SubjectMergeOperationDto } from "@/lib/contracts";

type Invalidated<T> = { preview: T; generation: number; permanent: boolean };

export function useSubjectPreviewRefresh(refresh: () => void) {
  const generation = useRef(0);
  const [settledGeneration, setSettledGeneration] = useState(0);
  const [pending, startTransition] = useTransition();
  const [merge, setMerge] = useState<Invalidated<SubjectDuplicateSetDto>[]>([]);
  const [undo, setUndo] = useState<Invalidated<SubjectMergeOperationDto>[]>([]);

  function refreshAfterConflict<T>(preview: T, code: string | null | undefined, save: (value: Invalidated<T>) => void) {
    const next = ++generation.current;
    save({ preview, generation: next, permanent: Boolean(code?.includes("SNAPSHOT") || code === "WORKSPACE_REVISION_CONFLICT") });
    // 刷新与完成标记进入同一 transition；任意旧 props 重建都不能提前解除瞬态冲突。
    startTransition(() => {
      refresh();
      setSettledGeneration(next);
    });
  }

  return {
    pending,
    invalidatedMerge: merge.filter((item) => item.permanent || pending || item.generation > settledGeneration).map((item) => item.preview),
    invalidatedUndo: undo.filter((item) => item.permanent || pending || item.generation > settledGeneration).map((item) => item.preview),
    invalidateMerge: (preview: SubjectDuplicateSetDto, code?: string | null) => refreshAfterConflict(preview, code,
      (value) => setMerge((items) => [...items.filter((item) => item.permanent), value])),
    invalidateUndo: (preview: SubjectMergeOperationDto, code?: string | null) => refreshAfterConflict(preview, code,
      (value) => setUndo((items) => [...items.filter((item) => item.permanent), value])),
  };
}
