import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { AppShell } from "@/components/layouts/app-shell";
import type { UserRole } from "@/types/auth";

export async function RoleGate({ allowedRole, children }: { allowedRole: UserRole; children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== allowedRole) redirect(dashboardPathForRole(user.role));
  return <AppShell user={user}>{children}</AppShell>;
}
