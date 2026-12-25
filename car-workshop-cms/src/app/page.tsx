import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { dashboardPathForRole } from "@/lib/auth/roles";

async function HomeRedirect(): Promise<null> {
  const user = await getCurrentUser();

  redirect(user ? dashboardPathForRole(user.role) : "/login");

  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-slate-50" />}
    >
      <HomeRedirect />
    </Suspense>
  );
}