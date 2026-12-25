import { Suspense } from "react";
import { RoleGate } from "@/components/auth/role-gate";
function LoadingShell() { return <div className="min-h-screen animate-pulse bg-slate-50" />; }
export default function MechanicLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<LoadingShell />}><RoleGate allowedRole="mechanic">{children}</RoleGate></Suspense>;
}
