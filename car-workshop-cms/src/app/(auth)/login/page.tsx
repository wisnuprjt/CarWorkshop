"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { BrandLockup } from "@/components/brand/brand-mark";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { vehicleOutline } from "@/components/vehicles/vehicle-illustration";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { broadcastAuthChange } from "@/lib/auth/client-session";
import type { AuthUser } from "@/types/auth";

type LoginResponse = { success: boolean; message?: string; data?: { user?: AuthUser } };

/** Engineering-drawing treatment for the brand panel: grid, side profile and dimension lines. */
function Blueprint() {
  const { outline, windows, wheels, ground, radius } = vehicleOutline("mpv");
  return (
    <svg viewBox="0 0 240 130" className="w-full max-w-xl" aria-hidden="true">
      <g fill="none" stroke="#e27a4e" strokeLinejoin="round">
        <path d={outline} strokeWidth="0.9" fill="#e27a4e" fillOpacity="0.06" />
        <path d={windows} strokeWidth="0.6" strokeOpacity="0.7" />
        {wheels.map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy={ground} r={radius} strokeWidth="0.9" />
            <circle cx={cx} cy={ground} r={radius * 0.45} strokeWidth="0.5" strokeOpacity="0.7" />
          </g>
        ))}
      </g>
      <g stroke="#a5a9ac" strokeOpacity="0.45" strokeWidth="0.4" fill="#a5a9ac" fillOpacity="0.6" fontSize="4" fontFamily="var(--font-geist-mono)">
        <path d={`M16 ${ground + 22} H226 M16 ${ground + 19} V${ground + 25} M226 ${ground + 19} V${ground + 25}`} fill="none" />
        <path d={`M${wheels[0]} ${ground + 14} V${ground + 30} M${wheels[1]} ${ground + 14} V${ground + 30}`} fill="none" strokeDasharray="1.5 1.5" />
        <text x="121" y={ground + 29} textAnchor="middle" stroke="none">WHEELBASE · INSPECTED</text>
        <path d="M232 22 V86 M229 22 H235 M229 86 H235" fill="none" />
      </g>
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  const fieldClass = "flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 transition-[border-color,box-shadow] focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-500/15";

  return (
    <main className="grid min-h-screen bg-[var(--background)] lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
      <section className="relative hidden overflow-hidden bg-[#16181a] text-[#f4f3ef] lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div aria-hidden="true" className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#f4f3ef_1px,transparent_1px),linear-gradient(90deg,#f4f3ef_1px,transparent_1px)] [background-size:32px_32px]" />
        <div className="relative"><BrandLockup tone="light" /></div>
        <div className="relative animate-enter space-y-10">
          <Blueprint />
          <div className="max-w-md">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#e27a4e]">Workshop operations</p>
            <h1 className="mt-4 text-[2.75rem] font-bold leading-[1.05] tracking-tight">Precision in every repair.</h1>
            <p className="mt-5 text-[15px] leading-7 text-[#a5a9ac]">From vehicle reception to final inspection: proposals, mechanic assignments and invoices for the whole workshop in one place.</p>
          </div>
        </div>
        <p className="relative text-xs text-[#73797d]">Separate workspaces for administrators, car owners and mechanics.</p>
      </section>

      <section className="relative flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between lg:justify-end">
          <span className="lg:hidden"><BrandLockup /></span>
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <div className="animate-enter">
            <h2 className="text-[1.9rem] font-bold tracking-tight text-slate-950">Sign in</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Use the email and password your workshop administrator registered for you.</p>

            <form onSubmit={submit} className="mt-9 space-y-5">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Email address</span>
                <span className={fieldClass}><Mail size={17} className="text-slate-400" /><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="h-full w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" /></span>
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-slate-700">Password</span>
                <span className={fieldClass}>
                  <LockKeyhole size={17} className="text-slate-400" />
                  <input type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" className="h-full w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} className="-mr-1 rounded-md p-1.5 text-slate-400 transition-colors hover:text-slate-700">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </span>
              </label>
              {error && <div role="alert" className="animate-fade rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
              <button type="submit" disabled={loading} className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60">
                {loading ? <><LoaderCircle size={17} className="animate-spin" />Signing in…</> : <>Sign in<ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" /></>}
              </button>
            </form>
            <p className="mt-10 text-xs leading-5 text-slate-400">No account yet? Accounts are created by the workshop, so ask your administrator for access.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
