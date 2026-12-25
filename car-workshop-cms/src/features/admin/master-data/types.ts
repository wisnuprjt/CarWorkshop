export type ManagedUserRecord = {
  id: number;
  name: string;
  email: string;
  role: "car_owner" | "mechanic";
  is_active: boolean;
  vehicles_count?: number;
  active_assignments_count?: number;
  total_assignments_count?: number;
  created_at?: string | null;
};

export type ServiceRecord = {
  id: number;
  name: string;
  description: string | null;
  price: string;
  is_active: boolean;
  created_at?: string | null;
};

export type VehicleRecord = {
  id: number;
  owner_id: number;
  license_plate: string;
  brand: string;
  model: string;
  production_year: number | null;
  color: string | null;
  owner?: { id: number; name: string; email: string; is_active?: boolean } | null;
  repair_orders_count?: number;
  created_at?: string | null;
};

export type ResourceRecord = ManagedUserRecord | ServiceRecord | VehicleRecord;

export type OwnerOption = {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
};

export type PaginationMeta = {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export type ApiListResponse<T> = {
  success: boolean;
  message?: string;
  data: T[];
  meta?: PaginationMeta;
};

export type ResourceKind = "car-owners" | "mechanics" | "services" | "vehicles";
