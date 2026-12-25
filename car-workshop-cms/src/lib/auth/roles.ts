import type { UserRole } from "@/types/auth";

export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "admin": return "/admin/dashboard";
    case "car_owner": return "/owner/dashboard";
    case "mechanic": return "/mechanic/dashboard";
  }
}
