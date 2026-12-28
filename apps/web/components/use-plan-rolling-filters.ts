"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useUrlSyncedFilters } from "@/lib/client/use-url-synced-filters";

export interface PlanRollingQuery {
  date?: string;
  subjectId?: string;
  status?: string;
  q?: string;
  resourceId?: string;
  syllabusNodeId?: string;
}

export function usePlanRollingFilters(query: PlanRollingQuery) {
  const router = useRouter();
  const canonicalSearch = query.q ?? "";
  const [searchQuery, setSearchQuery] = useState(canonicalSearch);
  const [observedSearch, setObservedSearch] = useState(canonicalSearch);
  const [searchSubmission, setSearchSubmission] = useState<{ query: string; input: string } | null>(null);
  const source = {
    date: query.date ?? "", subjectId: query.subjectId ?? "",
    status: query.status ?? "", q: canonicalSearch,
    resourceId: query.resourceId ?? "", syllabusNodeId: query.syllabusNodeId ?? "",
  };
  const { filters, commit: pushQuery, pending } = useUrlSyncedFilters({
    source,
    sourceKey: JSON.stringify(source),
    onCommit: (next) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(next)) {
        if (value) params.set(key, value);
      }
      router.push(`/roadmap/allocation?${params.toString()}`);
    },
  });
  if (observedSearch !== canonicalSearch || (searchSubmission && !pending)) {
    if (observedSearch !== canonicalSearch) setObservedSearch(canonicalSearch);
    if (!searchSubmission) setSearchQuery(canonicalSearch);
    else if (searchSubmission.query === canonicalSearch) {
      if (searchQuery === searchSubmission.input) setSearchQuery(canonicalSearch);
      setSearchSubmission(null);
    } else if (!pending) {
      setSearchQuery(canonicalSearch);
      setSearchSubmission(null);
    }
  }

  function submitSearch() {
    const submittedQuery = searchQuery.trim();
    setSearchSubmission({ query: submittedQuery, input: searchQuery });
    pushQuery({ q: submittedQuery });
  }

  return { filters, pushQuery, searchQuery, setSearchQuery, submitSearch };
}
