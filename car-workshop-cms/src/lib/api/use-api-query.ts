"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/api/client";
import { useLiveRefresh } from "@/lib/api/use-live-refresh";
import { errorText } from "@/lib/utils/format";

type QueryState<T> = { key: string | null; path: string | null; data: T | null; error: string };

/**
 * Client-side GET through the BFF. Pass `null` to skip the request.
 * Loading is derived from whether the latest request key has settled, so no state is set synchronously in the effect.
 * Data for the same path is kept while a reload is in flight to avoid flicker.
 * With `live: true` the query re-fetches in the background (see useLiveRefresh); a failed
 * background re-fetch keeps the last good data instead of replacing the page with an error.
 */
export function useApiQuery<T>(path: string | null, { live = false }: { live?: boolean } = {}) {
  const [version, setVersion] = useState(0);
  const key = path === null ? null : `${path}#${version}`;
  const [state, setState] = useState<QueryState<T>>({ key: null, path: null, data: null, error: "" });
  const background = useRef(false);

  useEffect(() => {
    if (path === null || key === null) return;
    const silent = background.current;
    background.current = false;
    let cancelled = false;
    apiRequest<T>(path)
      .then((data) => { if (!cancelled) setState({ key, path, data, error: "" }); })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState((current) => silent && current.path === path && current.data !== null
          ? { ...current, key }
          : { key, path, data: null, error: errorText(error) });
      });
    return () => { cancelled = true; };
  }, [path, key]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const backgroundReload = useCallback(() => {
    background.current = true;
    setVersion((current) => current + 1);
  }, []);
  useLiveRefresh(backgroundReload, { enabled: live && path !== null });

  const settled = state.key === key;

  return {
    data: state.path === path ? state.data : null,
    error: settled ? state.error : "",
    loading: key !== null && !settled,
    reload,
  };
}
