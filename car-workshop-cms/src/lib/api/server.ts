import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/auth/constants";
import { getApiBaseUrl } from "@/lib/api/config";
import { ApiError, getErrorMessage, readJsonSafely } from "@/lib/api/errors";

/** Server-only Laravel API client for Server Components and Route Handlers. */
export async function serverApiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) throw new ApiError("Unauthenticated", 401);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${getApiBaseUrl()}${normalizedPath}`, { ...init, headers, cache: "no-store" });
  const payload = await readJsonSafely(response);
  if (!response.ok) throw new ApiError(getErrorMessage(payload, `API request failed (${response.status})`), response.status);
  return payload as T;
}
