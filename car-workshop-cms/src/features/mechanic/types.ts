/** Shapes returned by the Laravel `/api/v1/mechanic/*` endpoints (JobResource, JobAssignmentResource). */

export type JobStatus = "pending" | "assigned" | "in_progress" | "done" | "cancelled";
export type AssignmentStatus = "assigned" | "in_progress" | "done" | "revoked";

export type MechanicAssignment = {
  id: number;
  job_id: number;
  assignment_round: number;
  status: AssignmentStatus;
  assigned_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  revoked_at: string | null;
};

export type MechanicJob = {
  id: number;
  job_code: string;
  job_type: "regular" | "rework";
  title: string;
  description: string | null;
  status: JobStatus;
  started_at: string | null;
  completed_at: string | null;
  repair_order?: {
    id: number;
    code: string;
    status: string;
    vehicle: { id: number; license_plate: string; brand: string; model: string; production_year?: number | null; color?: string | null } | null;
  };
  complaint?: { id: number; complaint_code: string; description: string; status: string } | null;
  /** The API returns only this mechanic's non-revoked assignments. */
  assignments?: MechanicAssignment[];
  created_at: string | null;
};

/** The assignment the mechanic can act on: the latest non-revoked one. */
export function currentAssignment(job: MechanicJob): MechanicAssignment | undefined {
  return [...(job.assignments ?? [])].sort((a, b) => b.assignment_round - a.assignment_round || b.id - a.id)[0];
}
