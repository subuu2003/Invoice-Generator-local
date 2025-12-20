import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";

export default function useQueryFilters(defaultPageSize = 10) {
  const [params, setParams] = useSearchParams();

  // query values from URL
  const initialQ = params.get("q") || "";
  const initialPage = Number(params.get("page") || 1);
  const initialPageSize = Number(params.get("page_size") || defaultPageSize);

  const [search, setSearch] = useState(initialQ);
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialPageSize);

  // Sync on browser navigation
  useEffect(() => {
    setSearch(params.get("q") || "");
    setPage(Number(params.get("page") || 1));
    setPageSize(Number(params.get("page_size") || defaultPageSize));
  }, [params]);

  const update = (updates) => {
    const next = new URLSearchParams(params.toString());

    if (updates.search !== undefined) {
      setSearch(updates.search);
      if (updates.search.trim()) next.set("q", updates.search.trim());
      else next.delete("q");

      // reset page if typing
      next.set("page", "1");
    }

    if (updates.page !== undefined) {
      setPage(updates.page);
      next.set("page", updates.page);
    }

    if (updates.pageSize !== undefined) {
      setPageSize(updates.pageSize);
      next.set("page_size", updates.pageSize);
    }

    setParams(next, { replace: true });
  };

  return {
    search,
    page,
    pageSize,
    updateSearch: (v) => update({ search: v }),
    updatePage: (p) => update({ page: p }),
    updatePageSize: (s) => update({ pageSize: s }),
  };
}
