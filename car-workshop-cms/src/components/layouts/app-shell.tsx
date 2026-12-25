"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { broadcastAuthChange, hardRedirectToLogin, onAuthChange } from "@/lib/auth/client-session";
import { Activity, Bell, BriefcaseBusiness, CarFront, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, Users, Wrench, X, type LucideIcon } from "lucide-react";
import type { AuthUser, UserRole } from "@/types/auth";

type NavItem = { label: string; href: string; icon: LucideIcon };
const navigation: Record<UserRole, NavItem[]> = {
  admin: [
    { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Car Owners", href: "/admin/car-owners", icon: Users },
    { label: "Mechanics", href: "/admin/mechanics", icon: Wrench },
    { label: "Services", href: "/admin/services", icon: ClipboardList },
    { label: "Vehicles", href: "/admin/vehicles", icon: CarFront },
    { label: "Repair Orders", href: "/admin/repair-orders", icon: BriefcaseBusiness },
    { label: "Job Management", href: "/admin/jobs", icon: Activity },
    { label: "Invoices", href: "/admin/invoices", icon: FileText },
  ],
  car_owner: [
    { label: "Dashboard", href: "/owner/dashboard", icon: LayoutDashboard },
    { label: "My Vehicles", href: "/owner/vehicles", icon: CarFront },
    { label: "Repair History", href: "/owner/repair-orders", icon: ClipboardList },
    { label: "Inspections", href: "/owner/inspections", icon: Activity },
    { label: "My Invoices", href: "/owner/invoices", icon: FileText },
  ],
  mechanic: [
    { label: "Dashboard", href: "/mechanic/dashboard", icon: LayoutDashboard },
    { label: "My Jobs", href: "/mechanic/jobs", icon: Wrench },
  ],
};
const roleLabels: Record<UserRole, string> = { admin: "Administrator", car_owner: "Car Owner", mechanic: "Mechanic" };

export function AppShell({ user, children }: { user: AuthUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const loggingOutRef = useRef(false);
  const items = navigation[user.role];

  useEffect(() => {
    // Signed out (or signed in as someone else) in another tab: this tab must not keep showing this session.
    const unsubscribe = onAuthChange((event) => {
      if (event === "logout") hardRedirectToLogin();
      else window.location.reload();
    });
    // A page restored from the browser's back/forward cache was never re-checked by the server: reload it.
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    window.addEventListener("pageshow", onPageShow);
    return () => { unsubscribe(); window.removeEventListener("pageshow", onPageShow); };
  }, []);

  async function logout() {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setLoggingOut(true);
    setLogoutError("");
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST", credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(15000),
      });
      // The BFF clears the HttpOnly session cookie on 200, and on 502 when Laravel could not confirm revocation.
      // Any other outcome means the cookie may still be set, so we must not pretend the user is signed out.
      if (!response.ok && response.status !== 502) throw new Error(`Sign out failed (${response.status}).`);
    } catch {
      loggingOutRef.current = false;
      setLoggingOut(false);
      setLogoutError("Sign out failed. You are still signed in. Check your connection and try again.");
      return;
    }
    broadcastAuthChange("logout");
    hardRedirectToLogin();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {mobileOpen && <button aria-label="Close menu overlay" className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <Link href="/" className="flex items-center gap-3" onClick={() => setMobileOpen(false)}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white"><CarFront size={20} /></span>
            <span><span className="block text-sm font-semibold">Car Workshop</span><span className="block text-[11px] text-slate-500">Management System</span></span>
          </Link>
          <button aria-label="Close menu" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        <div className="px-5 pb-3 pt-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Workspace</p><p className="mt-1 text-xs text-slate-500">{roleLabels[user.role]}</p></div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-5">
          {items.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || (href !== `/${user.role}/dashboard` && pathname.startsWith(`${href}/`));
            return <Link key={href} href={href} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}><Icon size={18} strokeWidth={1.8} />{label}</Link>;
          })}
        </nav>
        <div className="border-t border-slate-100 p-3">
          <div className="mb-2 flex items-center gap-3 rounded-xl px-3 py-2"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">{user.name.slice(0, 1).toUpperCase()}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{user.name}</p><p className="truncate text-xs text-slate-500">{roleLabels[user.role]}</p></div></div>
          <button onClick={logout} disabled={loggingOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"><LogOut size={18} />{loggingOut ? "Signing out..." : "Sign out"}</button>
          {logoutError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{logoutError}</p>}
        </div>
      </aside>
      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-3"><button aria-label="Open navigation" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)}><Menu size={20} /></button><div><p className="text-sm font-semibold text-slate-800">{items.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.label ?? "Workspace"}</p><p className="hidden text-xs text-slate-500 sm:block">Car Workshop Management System</p></div></div>
          <div className="flex items-center gap-3"><span aria-label="Notifications" title="Notifications" className="rounded-xl p-2 text-slate-400"><Bell size={18} /></span><div className="hidden text-right sm:block"><p className="text-xs font-semibold">{user.name}</p><p className="text-[11px] text-slate-500">{user.email}</p></div><div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">{user.name.slice(0, 1).toUpperCase()}</div></div>
        </header>
        <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
