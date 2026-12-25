"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { broadcastAuthChange, hardRedirectToLogin, onAuthChange } from "@/lib/auth/client-session";
import { Activity, BriefcaseBusiness, CarFront, ChevronRight, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, Users, Wrench, X, type LucideIcon } from "lucide-react";
import { BrandLockup } from "@/components/brand/brand-mark";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { AuthUser, UserRole } from "@/types/auth";

type NavItem = { label: string; href: string; icon: LucideIcon };
type NavGroup = { title?: string; items: NavItem[] };
const navigation: Record<UserRole, NavGroup[]> = {
  admin: [
    { title: "Operations", items: [
      { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { label: "Repair Orders", href: "/admin/repair-orders", icon: BriefcaseBusiness },
      { label: "Job Management", href: "/admin/jobs", icon: Activity },
      { label: "Invoices", href: "/admin/invoices", icon: FileText },
    ] },
    { title: "Directory", items: [
      { label: "Car Owners", href: "/admin/car-owners", icon: Users },
      { label: "Mechanics", href: "/admin/mechanics", icon: Wrench },
      { label: "Services", href: "/admin/services", icon: ClipboardList },
      { label: "Vehicles", href: "/admin/vehicles", icon: CarFront },
    ] },
  ],
  car_owner: [
    { items: [
      { label: "Dashboard", href: "/owner/dashboard", icon: LayoutDashboard },
      { label: "My Vehicles", href: "/owner/vehicles", icon: CarFront },
      { label: "Repair History", href: "/owner/repair-orders", icon: ClipboardList },
      { label: "Inspections", href: "/owner/inspections", icon: Activity },
      { label: "My Invoices", href: "/owner/invoices", icon: FileText },
    ] },
  ],
  mechanic: [
    { items: [
      { label: "Dashboard", href: "/mechanic/dashboard", icon: LayoutDashboard },
      { label: "My Jobs", href: "/mechanic/jobs", icon: Wrench },
    ] },
  ],
};
const roleLabels: Record<UserRole, string> = { admin: "Administrator", car_owner: "Car Owner", mechanic: "Mechanic" };
const workspaceLabels: Record<UserRole, string> = { admin: "Admin workspace", car_owner: "Customer portal", mechanic: "Mechanic workspace" };

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
}

export function AppShell({ user, children }: { user: AuthUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const loggingOutRef = useRef(false);
  const groups = navigation[user.role];
  const items = groups.flatMap((group) => group.items);
  const dashboardHref = items[0].href;
  const isActive = (href: string) => pathname === href || (href !== dashboardHref && pathname.startsWith(`${href}/`));
  const current = items.find((item) => isActive(item.href));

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
    <div className="min-h-screen bg-[var(--background)] text-slate-900">
      {mobileOpen && <button aria-label="Close menu overlay" className="fixed inset-0 z-40 animate-fade bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between px-5">
          <Link href={dashboardHref} className="rounded-lg" onClick={() => setMobileOpen(false)}><BrandLockup subtitle={workspaceLabels[user.role]} /></Link>
          <button aria-label="Close menu" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(false)}><X size={18} /></button>
        </div>
        <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 pb-5 pt-5">
          {groups.map((group, index) => (
            <div key={group.title ?? index}>
              {group.title && <p className="mb-2 px-3 text-[11px] font-medium text-slate-400">{group.title}</p>}
              <ul className="space-y-0.5">
                {group.items.map(({ label, href, icon: Icon }) => {
                  const active = isActive(href);
                  return (
                    <li key={href}>
                      <Link href={href} aria-current={active ? "page" : undefined} onClick={() => setMobileOpen(false)} className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${active ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
                        {active && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-blue-600" />}
                        <Icon size={17} strokeWidth={1.8} className={active ? "text-blue-600" : "text-slate-400"} />{label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">{initials(user.name)}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-900">{user.name}</p><p className="truncate text-xs text-slate-500">{user.email}</p></div>
          </div>
          <button onClick={logout} disabled={loggingOut} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-60"><LogOut size={17} strokeWidth={1.8} />{loggingOut ? "Signing out…" : "Sign out"}</button>
          {logoutError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{logoutError}</p>}
        </div>
      </aside>
      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-[var(--background)]/90 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-2">
            <button aria-label="Open navigation" className="-ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <Link href={dashboardHref} className="hidden shrink-0 text-slate-500 hover:text-slate-800 sm:inline">{roleLabels[user.role]}</Link>
              <ChevronRight size={14} className="hidden shrink-0 text-slate-300 sm:inline" />
              <span aria-current="page" className="truncate font-medium text-slate-900">{current?.label ?? "Workspace"}</span>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <div title={`${user.name} · ${user.email}`} className="hidden h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white sm:flex">{initials(user.name)}</div>
          </div>
        </header>
        <main key={pathname} className="mx-auto w-full max-w-[1500px] animate-enter px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
