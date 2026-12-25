import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/auth/constants";
import { getApiBaseUrl } from "@/lib/api/config";

export async function GET() {
  const store = await cookies();
  const token = store.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ success: false, message: "Unauthenticated." }, { status: 401 });

  let upstream: Response;
  try {
    upstream = await fetch(`${getApiBaseUrl()}/auth/me`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, cache: "no-store",
    });
  } catch {
    return NextResponse.json({ success: false, message: "Unable to connect to the authentication server." }, { status: 502 });
  }
  const payload = await upstream.json().catch(() => null);
  const response = NextResponse.json(payload ?? { success: false, message: "Invalid API response." }, { status: upstream.status });
  if (upstream.status === 401) response.cookies.set({ name: AUTH_COOKIE_NAME, value: "", httpOnly: true,
    secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0, expires: new Date(0) });
  return response;
}
