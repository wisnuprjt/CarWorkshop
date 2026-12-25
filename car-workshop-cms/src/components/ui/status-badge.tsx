import { humanize } from "@/lib/utils/format";

/** Colours for Repair Order, Job, Assignment, Complaint, Inspection and Invoice statuses. */
const STATUS_STYLES: Record<string, string> = {
  pending_diagnosis: "bg-slate-100 text-slate-700",
  awaiting_approval: "bg-amber-50 text-amber-700",
  approved: "bg-blue-50 text-blue-700",
  in_progress: "bg-indigo-50 text-indigo-700",
  ready_for_inspection: "bg-emerald-50 text-emerald-700",
  rework_required: "bg-orange-50 text-orange-700",
  completed: "bg-green-50 text-green-700",
  rejected: "bg-rose-50 text-rose-700",
  cancelled: "bg-slate-100 text-slate-500",
  pending: "bg-slate-100 text-slate-700",
  assigned: "bg-amber-50 text-amber-700",
  done: "bg-green-50 text-green-700",
  revoked: "bg-slate-100 text-slate-500",
  open: "bg-rose-50 text-rose-700",
  rework_in_progress: "bg-orange-50 text-orange-700",
  awaiting_reinspection: "bg-amber-50 text-amber-700",
  resolved: "bg-green-50 text-green-700",
  unresolved: "bg-rose-50 text-rose-700",
  satisfied: "bg-green-50 text-green-700",
  not_satisfied: "bg-orange-50 text-orange-700",
  issued: "bg-blue-50 text-blue-700",
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium leading-5 ${style}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {humanize(status)}
    </span>
  );
}
