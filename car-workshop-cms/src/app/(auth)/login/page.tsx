"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CarFront, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { broadcastAuthChange } from "@/lib/auth/client-session";
import type { AuthUser } from "@/types/auth";

type LoginResponse = { success: boolean; message?: string; data?: { user?: AuthUser } };

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ email, password }) });
      const payload = await response.json() as LoginResponse;
      if (!response.ok || !payload.success || !payload.data?.user) { setError(payload.message ?? "Unable to sign in. Check your credentials."); return; }
      broadcastAuthChange("login"); router.replace(dashboardPathForRole(payload.data.user.role)); router.refresh();
    } catch { setError("Unable to connect to the server. Please try again."); }
    finally { setLoading(false); }
  }

  return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10"><div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 md:grid-cols-2">
    <section className="hidden flex-col justify-between bg-slate-950 p-10 text-white md:flex"><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600"><CarFront size={24} /></span><div><p className="font-semibold">Car Workshop</p><p className="text-xs text-slate-400">Management System</p></div></div><div className="max-w-sm"><p className="text-sm font-medium text-blue-300">Workshop operations, simplified.</p><h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight">Keep every repair moving forward.</h1><p className="mt-4 text-sm leading-6 text-slate-400">Manage vehicles, service proposals, mechanic assignments, inspections, and invoices in one workspace.</p></div><p className="text-xs text-slate-500">Secure workspace access</p></section>
    <section className="p-7 sm:p-10"><div className="mb-8 flex items-center gap-3 md:hidden"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white"><CarFront size={21} /></span><div><p className="font-semibold">Car Workshop</p><p className="text-xs text-slate-500">Management System</p></div></div><div className="mb-8"><p className="text-sm font-medium text-blue-600">Welcome back</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Sign in to your account</h2><p className="mt-2 text-sm text-slate-500">Use your registered email and password to continue.</p></div>
      <form onSubmit={submit} className="space-y-5"><label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Email address</span><span className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10"><Mail size={18} className="text-slate-400" /><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="h-full w-full bg-transparent text-sm outline-none placeholder:text-slate-400" /></span></label>
      <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Password</span><span className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/10"><LockKeyhole size={18} className="text-slate-400" /><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="h-full w-full bg-transparent text-sm outline-none placeholder:text-slate-400" /></span></label>
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      <button type="submit" disabled={loading} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">{loading ? <LoaderCircle size={18} className="animate-spin" /> : <>Sign in <ArrowRight size={17} /></>}</button></form>
      <p className="mt-8 text-center text-xs leading-5 text-slate-400">Access is provided by your workshop administrator.</p></section></div></main>;
}
