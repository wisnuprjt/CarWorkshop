"use client";

/**
 * Browser-side session helpers.
 *
 * Leaving an authenticated area always uses a full page navigation (window.location), never router.replace():
 * Next.js keeps visited pages in an in-memory client cache for back/forward navigation, and only a full load clears it.
 * A soft navigation would let the Back button show the previous user's pages after sign-out.
 */

const CHANNEL_NAME = "cw-auth";
export type AuthBroadcast = "logout" | "login";

function channel(): BroadcastChannel | null {
  return typeof window !== "undefined" && "BroadcastChannel" in window ? new BroadcastChannel(CHANNEL_NAME) : null;
}

/** Tell other open tabs that the session changed. Carries no user data. */
export function broadcastAuthChange(event: AuthBroadcast): void {
  const ch = channel();
  if (!ch) return;
  ch.postMessage(event);
  ch.close();
}

/** Subscribe to session changes made in other tabs. Returns an unsubscribe function. */
export function onAuthChange(handler: (event: AuthBroadcast) => void): () => void {
  const ch = channel();
  if (!ch) return () => undefined;
  ch.onmessage = (message: MessageEvent) => {
    if (message.data === "logout" || message.data === "login") handler(message.data);
  };
  return () => ch.close();
}

/** Full navigation to the login page, discarding all in-memory client state and cached pages. */
export function hardRedirectToLogin(): void {
  if (typeof window === "undefined" || window.location.pathname === "/login") return;
  window.location.replace("/login");
}
