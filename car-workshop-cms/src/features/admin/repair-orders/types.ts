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

export type ApiResourceResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type RepairOrderStatus =
  | "pending_diagnosis"
  | "awaiting_approval"
  | "approved"
  | "rejected"
  | "in_progress"
  | "ready_for_inspection"
  | "rework_required"
  | "completed"
  | "cancelled";

export type RepairOrderVehicle = {
  id: number;
  license_plate: string;
  brand: string;
  model: string;
  production_year?: number | null;
  color?: string | null;
  owner?: { id: number; name: string; email?: string } | null;
};

export type RepairOrderRecord = {
  id: number;
  code: string;
  status: RepairOrderStatus | string;
  diagnosis: string | null;
  received_at: string;
  proposal_submitted_at?: string | null;
  approved_at?: string | null;
  rejected_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  vehicle?: RepairOrderVehicle | null;
  repair_items?: RepairItemRecord[];
  proposal_total?: string | number | null;
  jobs?: Array<{ id: number; job_code: string; job_type: string; title: string; status: string }>;
  inspections?: Array<{ id: number; result: string; inspected_at: string | null }>;
  complaints?: Array<{ id: number; complaint_code: string; description: string; status: string }>;
  status_histories?: Array<{
    id: number;
    from_status: string | null;
    to_status: string;
    notes: string | null;
    changed_at: string;
    changed_by?: { id: number; name: string } | null;
  }>;
};

export type RepairItemRecord = {
  id: number;
  repair_order_id: number;
  service_id: number;
  service_name: string;
  description: string | null;
  unit_price: string;
  quantity: number;
  subtotal: string;
  notes: string | null;
  service?: { id: number; name: string; is_active: boolean } | null;
};

export type VehicleOption = {
  id: number;
  owner_id?: number;
  license_plate: string;
  brand: string;
  model: string;
  production_year?: number | null;
  owner?: { id: number; name: string; email?: string } | null;
};

export type ServiceOption = {
  id: number;
  name: string;
  description: string | null;
  price: string;
  is_active: boolean;
};
