import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/auth/constants";
import { getApiBaseUrl } from "@/lib/api/config";

export async function POST() {
  const store = await cookies();
  const token = store.get(AUTH_COOKIE_NAME)?.value;
  let revokeFailed = false;

  if (token) {
    try {
      const result = await fetch(`${getApiBaseUrl()}/auth/logout`, {
        method: "POST", headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, cache: "no-store",
        // Never let a slow or unreachable Laravel keep the user stuck on "Signing out…"; the cookie is cleared regardless.
        signal: AbortSignal.timeout(5000),
      });
      if (!result.ok && result.status !== 401) revokeFailed = true;
    } catch { revokeFailed = true; }
  }

  const response = NextResponse.json(
    revokeFailed
      ? { success: false, message: "Local session cleared, but Laravel could not confirm token revocation." }
      : { success: true, message: "Logged out successfully." },
    { status: revokeFailed ? 502 : 200 },
  );
  response.cookies.set({ name: AUTH_COOKIE_NAME, value: "", httpOnly: true,
    secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0, expires: new Date(0) });
  return response;
}
