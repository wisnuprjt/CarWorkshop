import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/auth/constants";
import { getApiBaseUrl } from "@/lib/api/config";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxyRequest(request: Request, context: RouteContext) {
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("origin");
  if (!(["GET", "HEAD", "OPTIONS"].includes(request.method)) && origin) {
    try {
      if (new URL(origin).origin !== requestUrl.origin) {
        return NextResponse.json({ success: false, message: "Cross-origin request blocked." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ success: false, message: "Invalid request origin." }, { status: 403 });
    }
  }

  const store = await cookies();
  const token = store.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ success: false, message: "Unauthenticated." }, { status: 401 });

  const { path } = await context.params;
  const upstreamUrl = `${getApiBaseUrl()}/${path.map(encodeURIComponent).join("/")}${requestUrl.search}`;
  const headers = new Headers({ Accept: "application/json", Authorization: `Bearer ${token}` });
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();

  try {
    const upstream = await fetch(upstreamUrl, { method: request.method, headers, body, cache: "no-store", redirect: "manual" });
    const outgoingHeaders = new Headers();
    const responseType = upstream.headers.get("content-type");
    if (responseType) outgoingHeaders.set("Content-Type", responseType);
    const response = new NextResponse(upstream.body, { status: upstream.status, headers: outgoingHeaders });
    // Laravel rejected the token (revoked, expired or user deactivated): drop the stale cookie so route guards see no session.
    if (upstream.status === 401) {
      response.cookies.set({ name: AUTH_COOKIE_NAME, value: "", httpOnly: true,
        secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0, expires: new Date(0) });
    }
    return response;
  } catch {
    return NextResponse.json({ success: false, message: "Unable to connect to the Car Workshop API." }, { status: 502 });
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
