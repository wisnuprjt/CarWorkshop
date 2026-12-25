"use client";

import { useEffect, useRef } from "react";

/** How often open pages re-fetch workflow data (statuses, complaints, assignments). */
export const LIVE_REFRESH_MS = 10_000;

/** Focus and visibilitychange often fire together; ignore a second trigger inside this window. */
const MIN_GAP_MS = 1_000;

/**
 * Keeps a page in step with changes made by other users (admin, owner, mechanic) by polling.
 * Calls `onRefresh` every `intervalMs` while the tab is visible, and immediately when the
 * tab or window becomes active again. Pass `enabled: false` while a form that would be
 * disturbed by fresh data is open.
 */
export function useLiveRefresh(onRefresh: () => void, { enabled = true, intervalMs = LIVE_REFRESH_MS } = {}) {
  const callback = useRef(onRefresh);

  useEffect(() => {
    callback.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled) return;
    let lastRun = Date.now();

    const run = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastRun < MIN_GAP_MS) return;
      lastRun = Date.now();
      callback.current();
    };

    const timer = window.setInterval(run, intervalMs);
    document.addEventListener("visibilitychange", run);
    window.addEventListener("focus", run);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("focus", run);
    };
  }, [enabled, intervalMs]);
}
