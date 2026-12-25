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

export type MechanicOption = {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
};

export type JobVehicle = {
  id: number;
  license_plate: string;
  brand: string;
  model: string;
  owner?: { id: number; name: string } | null;
};

export type JobRecord = {
  id: number;
  job_code: string;
  job_type: "regular" | "rework" | string;
  title: string;
  description: string | null;
  status: "pending" | "assigned" | "in_progress" | "done" | "cancelled" | string;
  started_at: string | null;
  completed_at: string | null;
  repair_order?: {
    id: number;
    code: string;
    status: string;
    vehicle?: JobVehicle | null;
  } | null;
  complaint?: {
    id: number;
    complaint_code: string;
    description: string;
    status: string;
  } | null;
  created_by?: { id: number; name: string } | null;
  assignments?: JobAssignment[];
  created_at?: string | null;
  updated_at?: string | null;
};

export type JobAssignment = {
  id: number;
  job_id: number;
  mechanic?: { id: number; name: string; email: string } | null;
  assigned_by?: { id: number; name: string } | null;
  assignment_round: number;
  status: "assigned" | "in_progress" | "done" | "revoked" | string;
  assigned_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  revoked_at: string | null;
  revocation_reason: string | null;
  revoked_by?: { id: number; name: string } | null;
};

export type RepairOrderComplaint = {
  id: number;
  complaint_code: string;
  description: string;
  status: string;
};

export type RepairOrderLookup = {
  id: number;
  code: string;
  status: string;
  complaints?: RepairOrderComplaint[];
};
