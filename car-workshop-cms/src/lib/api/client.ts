import { ApiError, getErrorMessage, readJsonSafely } from "@/lib/api/errors";
import { hardRedirectToLogin } from "@/lib/auth/client-session";

/** Browser API client: all application requests pass through the same-origin Next.js BFF. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  const response = await fetch(`/api/backend${normalizedPath}`, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });
  const payload = await readJsonSafely(response);
  // 401 means the session is gone (signed out elsewhere, revoked or expired): leave the protected area entirely.
  if (response.status === 401) hardRedirectToLogin();
  if (!response.ok) {
    const errors = typeof payload === "object" && payload !== null && "errors" in payload
      ? payload.errors as Record<string, string[]> : undefined;
    throw new ApiError(getErrorMessage(payload, `API request failed (${response.status})`), response.status, errors);
  }
  return payload as T;
}

export function apiJsonRequest<T>(path: string, method: "POST" | "PATCH" | "PUT" | "DELETE", body?: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
