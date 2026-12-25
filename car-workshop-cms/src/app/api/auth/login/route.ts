import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, AUTH_COOKIE_MAX_AGE_SECONDS } from "@/lib/auth/constants";
import { getApiBaseUrl } from "@/lib/api/config";
import { getErrorMessage, readJsonSafely } from "@/lib/api/errors";
import type { AuthUser, UserRole } from "@/types/auth";

function isRole(value: unknown): value is UserRole {
  return value === "admin" || value === "car_owner" || value === "mechanic";
}
function isUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) return false;
  const user = value as Record<string, unknown>;
  return typeof user.id === "number" && typeof user.name === "string" && typeof user.email === "string" && isRole(user.role);
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ success: false, message: "Invalid JSON request body." }, { status: 400 }); }

  if (typeof body !== "object" || body === null || !("email" in body) || !("password" in body) ||
      typeof body.email !== "string" || typeof body.password !== "string" || !body.email.trim() || !body.password) {
    return NextResponse.json({ success: false, message: "Email and password are required." }, { status: 422 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${getApiBaseUrl()}/auth/login`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ email: body.email.trim(), password: body.password }), cache: "no-store",
    });
  } catch {
    return NextResponse.json({ success: false, message: "Unable to connect to the authentication server." }, { status: 502 });
  }

  const payload = await readJsonSafely(upstream) as {
    success?: boolean; message?: string;
    data?: { access_token?: string; expires_in?: number; user?: unknown };
  } | null;

  if (!upstream.ok) return NextResponse.json(payload ?? { success: false, message: "Login failed." }, { status: upstream.status });

  const token = payload?.data?.access_token;
  const user = payload?.data?.user;
  if (typeof token !== "string" || !token || !isUser(user)) {
    return NextResponse.json({ success: false, message: getErrorMessage(payload, "Invalid authentication response.") }, { status: 502 });
  }

  const maxAge = typeof payload.data?.expires_in === "number"
    ? Math.min(payload.data.expires_in, AUTH_COOKIE_MAX_AGE_SECONDS) : AUTH_COOKIE_MAX_AGE_SECONDS;
  const response = NextResponse.json({ success: true, message: payload.message ?? "Login successful.", data: { user } });
  response.cookies.set({
    name: AUTH_COOKIE_NAME, value: token, httpOnly: true,
    secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge,
  });
  return response;
}
