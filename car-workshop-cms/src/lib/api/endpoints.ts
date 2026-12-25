export const apiEndpoints = {
  auth: { login: "/api/auth/login", logout: "/api/auth/logout", me: "/api/auth/me" },
  admin: {
    carOwners: "/admin/car-owners", mechanics: "/admin/mechanics", services: "/admin/services",
    vehicles: "/admin/vehicles", repairOrders: "/admin/repair-orders", jobs: "/admin/jobs", invoices: "/admin/invoices",
  },
  owner: { vehicles: "/owner/vehicles", repairOrders: "/owner/repair-orders", invoices: "/owner/invoices" },
  mechanic: { jobs: "/mechanic/jobs" },
} as const;
