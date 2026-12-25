import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/auth/constants";
import { getApiBaseUrl } from "@/lib/api/config";
import type { AuthUser, UserRole } from "@/types/auth";

function isRole(value: unknown): value is UserRole {
  return value === "admin" || value === "car_owner" || value === "mechanic";
}

function extractUser(payload: unknown): AuthUser | null {
  if (typeof payload !== "object" || payload === null) return null;
  const root = payload as Record<string, unknown>;
  const data = typeof root.data === "object" && root.data !== null ? root.data as Record<string, unknown> : root;
  const candidate = ("user" in data ? data.user : data) as unknown;
  if (typeof candidate !== "object" || candidate === null) return null;
  const user = candidate as Record<string, unknown>;
  if (typeof user.id !== "number" || typeof user.name !== "string" || typeof user.email !== "string" || !isRole(user.role)) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

/** Resolves identity and role from Laravel; never trusts a role supplied by the browser. */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const response = await fetch(`${getApiBaseUrl()}/auth/me`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    return extractUser(await response.json());
  } catch { return null; }
}
