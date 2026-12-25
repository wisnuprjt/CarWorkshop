/** Shapes returned by the Laravel `/api/v1/owner/*` endpoints (see app/Http/Resources/Api/V1). */

export type RepairOrderStatus =
  | "pending_diagnosis" | "awaiting_approval" | "approved" | "in_progress" | "ready_for_inspection"
  | "rework_required" | "completed" | "rejected" | "cancelled";

export type ComplaintStatus = "open" | "rework_in_progress" | "awaiting_reinspection" | "resolved";

export type VehicleSummary = {
  id: number;
  license_plate: string;
  brand: string;
  model: string;
  production_year?: number | null;
  color?: string | null;
};

export type OwnerVehicle = VehicleSummary & {
  repair_orders_count?: number;
  repair_orders?: { id: number; code: string; status: RepairOrderStatus; received_at: string | null; completed_at: string | null }[];
  created_at: string | null;
};

export type OwnerRepairItem = {
  id: number;
  service_name: string;
  description: string | null;
  unit_price: string;
  quantity: number;
  subtotal: string;
  notes: string | null;
};

export type OwnerComplaintSummary = { id: number; complaint_code: string; description: string; status: ComplaintStatus };

export type OwnerRepairOrder = {
  id: number;
  code: string;
  status: RepairOrderStatus;
  diagnosis: string | null;
  received_at: string | null;
  proposal_submitted_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  vehicle?: VehicleSummary;
  repair_items?: OwnerRepairItem[];
  proposal_total?: string;
  jobs?: { id: number; job_code: string; job_type: "regular" | "rework"; title: string; status: string }[];
  inspections?: { id: number; result: "satisfied" | "not_satisfied"; inspected_at: string | null }[];
  complaints?: OwnerComplaintSummary[];
  status_histories?: {
    id: number;
    from_status: RepairOrderStatus | null;
    to_status: RepairOrderStatus | null;
    notes: string | null;
    changed_at: string | null;
    changed_by: { id: number; name: string } | null;
  }[];
};

export type ComplaintReview = {
  id: number;
  complaint_id: number;
  inspection_id: number;
  result: "resolved" | "unresolved";
  notes: string | null;
  reviewed_at: string | null;
};

export type OwnerInspection = {
  id: number;
  repair_order_id: number;
  result: "satisfied" | "not_satisfied";
  notes: string | null;
  inspected_at: string | null;
  complaint_reviews?: ComplaintReview[];
};

export type OwnerComplaint = OwnerComplaintSummary & {
  repair_order_id: number;
  resolved_at: string | null;
  reported_at: string | null;
  rework_jobs?: { id: number; job_code: string; title: string; status: string }[];
};

export type InspectionResult = {
  inspection: OwnerInspection;
  repair_order: { id: number; code: string; status: RepairOrderStatus };
  invoice: OwnerInvoice | null;
};

export type OwnerInvoice = {
  id: number;
  invoice_number: string;
  status: string;
  subtotal: string;
  total: string;
  issued_at: string | null;
  repair_order?: { id: number; code: string; status: RepairOrderStatus; vehicle: VehicleSummary | null };
  items?: { id: number; repair_item_id: number; description: string; quantity: number; unit_price: string; line_total: string }[];
};

/** Statuses in which the owner still has to act. */
export const OWNER_ACTION_STATUSES: RepairOrderStatus[] = ["awaiting_approval", "ready_for_inspection"];
export const ACTIVE_REPAIR_STATUSES: RepairOrderStatus[] = ["approved", "in_progress", "ready_for_inspection", "rework_required"];
