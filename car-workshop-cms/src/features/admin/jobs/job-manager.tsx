"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LoaderCircle,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { VehicleProfile } from "@/components/vehicles/vehicle-profile";
import { apiJsonRequest, apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { useLiveRefresh } from "@/lib/api/use-live-refresh";
import { ComplaintReworkPanel } from "./complaint-rework-panel";
import type {
  ApiListResponse,
  ApiResourceResponse,
  JobAssignment,
  JobRecord,
  MechanicOption,
  PaginationMeta,
} from "@/features/admin/jobs/types";

const INITIAL_META: PaginationMeta = { current_page: 1, per_page: 10, total: 0, last_page: 1 };
const JOB_STATUSES = ["pending", "assigned", "in_progress", "done", "cancelled"] as const;
const JOB_TYPES = ["regular", "rework"] as const;

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const validation = error.errors ? Object.values(error.errors).flat().join(" ") : "";
    return validation ? `${error.message} ${validation}` : error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function dateLabel(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function humanize(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusClass(status: string): string {
  const styles: Record<string, string> = {
    pending: "bg-slate-100 text-slate-700",
    assigned: "bg-blue-50 text-blue-700",
    in_progress: "bg-amber-50 text-amber-700",
    done: "bg-emerald-50 text-emerald-700",
    cancelled: "bg-rose-50 text-rose-700",
    revoked: "bg-slate-100 text-slate-500",
  };
  return styles[status] ?? "bg-slate-100 text-slate-600";
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}>
      {humanize(status)}
    </span>
  );
}

function Modal({ title, description, onClose, children, wide = false }: {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <section role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${wide ? "max-w-4xl" : "max-w-xl"}`}>
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
            {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </section>
    </div>
  );
}

export function JobManager() {
  const [rows, setRows] = useState<JobRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(INITIAL_META);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [mechanicFilter, setMechanicFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [mechanics, setMechanics] = useState<MechanicOption[]>([]);
  const [mechanicsError, setMechanicsError] = useState("");

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<JobRecord | null>(null);
  const [assignments, setAssignments] = useState<JobAssignment[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);
  const [mechanicId, setMechanicId] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), per_page: "10" });
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (typeFilter !== "all") params.set("job_type", typeFilter);
    if (mechanicFilter !== "all") params.set("mechanic_id", mechanicFilter);

    apiRequest<ApiListResponse<JobRecord>>(`/admin/jobs?${params.toString()}`)
      .then((response) => {
        if (cancelled) return;
        setRows(Array.isArray(response.data) ? response.data : []);
        setMeta(response.meta ?? { ...INITIAL_META, current_page: page, total: response.data?.length ?? 0 });
        setPageError("");
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setRows([]);
          setPageError(errorText(error));
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [page, statusFilter, typeFilter, mechanicFilter, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    apiRequest<ApiListResponse<MechanicOption>>("/admin/mechanics?per_page=100")
      .then((response) => {
        if (cancelled) return;
        setMechanics(response.data ?? []);
        setMechanicsError("");
      })
      .catch((error: unknown) => { if (!cancelled) setMechanicsError(errorText(error)); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    Promise.all([
      apiRequest<ApiResourceResponse<JobRecord>>(`/admin/jobs/${selectedId}`),
      apiRequest<ApiListResponse<JobAssignment>>(`/admin/jobs/${selectedId}/assignments`),
    ])
      .then(([jobResponse, assignmentResponse]) => {
        if (cancelled) return;
        setDetail(jobResponse.data);
        setAssignments(assignmentResponse.data ?? []);
        setDetailError("");
      })
      .catch((error: unknown) => { if (!cancelled) setDetailError(errorText(error)); })
      .finally(() => { if (!cancelled) setDetailLoading(false); });
    return () => { cancelled = true; };
  }, [selectedId, refreshKey]);

  // Pick up status changes made by Owners and Mechanics; paused while the assign form is open.
  useLiveRefresh(() => setRefreshKey((value) => value + 1), { enabled: !assignOpen });

  const activeMechanics = mechanics.filter((mechanic) => mechanic.is_active);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((job) => [
      job.job_code,
      job.title,
      job.job_type,
      job.status,
      job.repair_order?.code,
      job.repair_order?.vehicle?.license_plate,
      job.repair_order?.vehicle?.owner?.name,
      job.complaint?.complaint_code,
    ].some((value) => value?.toLowerCase().includes(term)));
  }, [rows, search]);

  function refresh() {
    if (selectedId !== null) setDetailLoading(true);
    setLoading(true);
    setRefreshKey((value) => value + 1);
  }

  function openDetails(id: number) {
    setDetail(null);
    setAssignments([]);
    setDetailError("");
    setDetailLoading(true);
    setAssignOpen(false);
    setSelectedId(id);
  }

  async function assignMechanic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail || !mechanicId) return;
    setAssigning(true);
    setDetailError("");
    try {
      await apiJsonRequest(`/admin/jobs/${detail.id}/assignments`, "POST", { mechanic_id: Number(mechanicId) });
      setAssignOpen(false);
      setMechanicId("");
      refresh();
    } catch (error) {
      setDetailError(errorText(error));
    } finally {
      setAssigning(false);
    }
  }

  async function revokeAssignment(assignment: JobAssignment) {
    if (!detail) return;
    const reason = window.prompt(`Reason for revoking ${assignment.mechanic?.name ?? "this"} assignment:`);
    if (reason === null) return;
    if (reason.trim().length < 3) {
      setDetailError("Please enter a revocation reason with at least 3 characters.");
      return;
    }
    setRevokingId(assignment.id);
    setDetailError("");
    try {
      await apiJsonRequest(`/admin/job-assignments/${assignment.id}/revoke`, "POST", { reason: reason.trim() });
      refresh();
    } catch (error) {
      setDetailError(errorText(error));
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-600">Workshop Operations</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Job Management</h1>
          <p className="mt-1 text-sm text-slate-500">Assign mechanics, monitor job execution, and coordinate rework.</p>
        </div>
        <button type="button" onClick={refresh} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RefreshCw size={16} /> Refresh</button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Jobs", value: meta.total, icon: ClipboardList },
          { label: "Pending on Page", value: rows.filter((job) => job.status === "pending").length, icon: BriefcaseBusiness },
          { label: "In Progress on Page", value: rows.filter((job) => job.status === "in_progress").length, icon: Wrench },
          { label: "Active Mechanics", value: activeMechanics.length, icon: Users },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between"><p className="text-xs font-medium text-slate-500">{item.label}</p><item.icon size={17} className="text-slate-400" /></div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_180px_190px]">
        <label className="relative block"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search current page: job, RO, vehicle, or owner..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" /></label>
        <label className="relative"><select value={statusFilter} onChange={(event) => { setPage(1); setLoading(true); setStatusFilter(event.target.value); }} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-9 text-sm text-slate-700 outline-none focus:border-blue-400"><option value="all">All statuses</option>{JOB_STATUSES.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /></label>
        <label className="relative"><select value={typeFilter} onChange={(event) => { setPage(1); setLoading(true); setTypeFilter(event.target.value); }} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-9 text-sm text-slate-700 outline-none focus:border-blue-400"><option value="all">All job types</option>{JOB_TYPES.map((type) => <option key={type} value={type}>{humanize(type)}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /></label>
        <label className="relative"><select value={mechanicFilter} onChange={(event) => { setPage(1); setLoading(true); setMechanicFilter(event.target.value); }} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-9 text-sm text-slate-700 outline-none focus:border-blue-400"><option value="all">All mechanics</option>{mechanics.map((mechanic) => <option key={mechanic.id} value={mechanic.id}>{mechanic.name}{mechanic.is_active ? "" : " (Inactive)"}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /></label>
      </div>

      {pageError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{pageError}<button type="button" onClick={refresh} className="ml-auto shrink-0 font-semibold underline">Retry</button></div>}
      {mechanicsError && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Mechanic options could not be loaded: {mechanicsError}</div>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-slate-900">All Jobs</h2><p className="mt-1 text-xs text-slate-500">{meta.total} records · Select a Job to inspect assignments and history.</p></div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">Admin view</span></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead className="bg-slate-50"><tr>{["Job", "Type", "Repair Order", "Vehicle", "Mechanics", "Status", "Created", ""].map((heading) => <th key={heading} className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
          {loading ? <tr><td colSpan={8} className="px-5 py-14 text-center text-sm text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={17} />Loading jobs...</td></tr> : filteredRows.length === 0 ? <tr><td colSpan={8} className="px-5 py-14 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500"><ClipboardList size={19} /></div><p className="mt-3 text-sm font-medium text-slate-700">No Jobs found</p><p className="mt-1 text-xs text-slate-500">Jobs are generated from approved Repair Orders. Rework Jobs are created from eligible Complaints.</p></td></tr> : filteredRows.map((job) => {
            const activeAssignments = (job.assignments ?? []).filter((assignment) => !assignment.revoked_at);
            return <tr key={job.id} className="transition hover:bg-slate-50/70">
              <td className="px-5 py-4"><p className="text-sm font-semibold text-slate-800">{job.job_code}</p><p className="mt-0.5 max-w-[220px] truncate text-xs text-slate-500">{job.title}</p></td>
              <td className="px-5 py-4"><span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${job.job_type === "rework" ? "bg-orange-50 text-orange-700" : "bg-slate-100 text-slate-700"}`}>{humanize(job.job_type)}</span></td>
              <td className="px-5 py-4"><p className="text-sm font-medium text-slate-700">{job.repair_order?.code ?? "—"}</p>{job.repair_order?.status && <p className="mt-1 text-xs text-slate-500">RO: {humanize(job.repair_order.status)}</p>}</td>
              <td className="px-5 py-4"><div className="flex items-center gap-3">{job.repair_order?.vehicle && <VehicleIllustration vehicle={job.repair_order.vehicle} size="sm" />}<div><p className="text-sm text-slate-700">{job.repair_order?.vehicle ? `${job.repair_order.vehicle.brand} ${job.repair_order.vehicle.model}` : "—"}</p><p className="text-xs text-slate-500">{job.repair_order?.vehicle?.license_plate ?? ""}</p></div></div></td>
              <td className="px-5 py-4 text-sm text-slate-600">{activeAssignments.length > 0 ? activeAssignments.map((assignment) => assignment.mechanic?.name ?? "Mechanic").join(", ") : "Unassigned"}</td>
              <td className="px-5 py-4"><StatusBadge status={job.status} /></td>
              <td className="px-5 py-4 text-sm text-slate-500">{dateLabel(job.created_at)}</td>
              <td className="px-5 py-4 text-right"><button type="button" onClick={() => openDetails(job.id)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">Manage <ArrowRight size={14} /></button></td>
            </tr>;
          })}
        </tbody></table></div>
        <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500">Page {meta.current_page} of {Math.max(meta.last_page, 1)} · {meta.total} total</p><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => Math.max(1, value - 1)); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 disabled:opacity-40"><ChevronLeft size={14} /> Previous</button><button type="button" disabled={page >= meta.last_page} onClick={() => { setLoading(true); setPage((value) => value + 1); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 disabled:opacity-40">Next <ChevronRight size={14} /></button></div></div>
      </section>

      <ComplaintReworkPanel refreshKey={refreshKey} onCreated={() => setRefreshKey((value) => value + 1)} />

      {selectedId !== null && <Modal title={detail?.job_code ?? "Job Details"} description="Review execution details and manage mechanic assignments." onClose={() => { setSelectedId(null); setDetail(null); setAssignments([]); }} wide>
        {detailLoading ? <div className="py-16 text-center text-sm text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={18} />Loading Job details...</div> : detailError && !detail ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{detailError}</div> : detail ? <div className="space-y-5">
          {detailError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{detailError}</div>}
          <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Job Status</p><div className="mt-2"><StatusBadge status={detail.status} /></div></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Job Type</p><p className="mt-2 text-sm font-semibold text-slate-800">{humanize(detail.job_type)}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Repair Order</p><p className="mt-2 text-sm font-semibold text-slate-800">{detail.repair_order?.code ?? "—"}</p></div></div>
          {detail.repair_order?.vehicle && <VehicleProfile vehicle={detail.repair_order.vehicle} details={[{ label: "Car Owner", value: detail.repair_order.vehicle.owner?.name ?? "—" }]} />}
          <section className="rounded-xl border border-slate-200 p-4"><div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><h3 className="text-sm font-semibold text-slate-900">{detail.title}</h3><p className="mt-1 text-sm text-slate-500">{detail.description || "No additional description."}</p>{detail.repair_order?.vehicle && <p className="mt-2 text-xs text-slate-500">{detail.repair_order.vehicle.brand} {detail.repair_order.vehicle.model} · {detail.repair_order.vehicle.license_plate} · {detail.repair_order.vehicle.owner?.name ?? "Owner unavailable"}</p>}{detail.complaint && <p className="mt-2 text-xs text-orange-700">Complaint {detail.complaint.complaint_code}: {detail.complaint.description}</p>}</div><div className="text-xs text-slate-500 sm:text-right"><p>Started: {dateLabel(detail.started_at)}</p><p className="mt-1">Completed: {dateLabel(detail.completed_at)}</p></div></div></section>
          <section className="overflow-hidden rounded-xl border border-slate-200"><div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-sm font-semibold text-slate-900">Mechanic Assignments</h3><p className="text-xs text-slate-500">Assign one active Mechanic at a time. Assignment rounds are generated by the backend.</p></div><button type="button" onClick={() => setAssignOpen((value) => !value)} disabled={!(["pending", "assigned"].includes(detail.status))} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"><UserPlus size={14} /> Assign Mechanic</button></div>
            {assignOpen && <form onSubmit={(event) => void assignMechanic(event)} className="grid gap-2 border-b border-slate-100 bg-blue-50/50 p-4 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Active Mechanic</span><select required value={mechanicId} onChange={(event) => setMechanicId(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">Select a Mechanic</option>{activeMechanics.map((mechanic) => <option key={mechanic.id} value={mechanic.id}>{mechanic.name} · {mechanic.email}</option>)}</select>{activeMechanics.length === 0 && <span className="mt-1 block text-xs text-amber-700">No active Mechanics are available.</span>}</label><div className="flex items-end"><button type="submit" disabled={assigning || !mechanicId} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50 sm:w-auto">{assigning ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />} Confirm Assignment</button></div></form>}
            <div className="divide-y divide-slate-100">{assignments.length === 0 ? <div className="px-4 py-9 text-center"><Users className="mx-auto text-slate-300" size={25} /><p className="mt-2 text-sm font-medium text-slate-700">No assignments yet</p><p className="mt-1 text-xs text-slate-500">Assign an active Mechanic to start the job workflow.</p></div> : assignments.map((assignment) => {
              const canRevoke = assignment.status === "assigned" && !assignment.started_at && !assignment.revoked_at;
              return <div key={assignment.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-slate-800">{assignment.mechanic?.name ?? "Mechanic"}</p><StatusBadge status={assignment.status} /><span className="text-xs text-slate-400">Round {assignment.assignment_round}</span></div><p className="mt-1 text-xs text-slate-500">{assignment.mechanic?.email ?? "—"} · Assigned {dateLabel(assignment.assigned_at)}</p>{assignment.revocation_reason && <p className="mt-1 text-xs text-rose-600">Revocation reason: {assignment.revocation_reason}</p>}</div>{canRevoke && <button type="button" disabled={revokingId === assignment.id} onClick={() => void revokeAssignment(assignment)} className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">{revokingId === assignment.id ? <LoaderCircle size={13} className="animate-spin" /> : <X size={13} />} Revoke</button>}</div>;
            })}</div>
          </section>
        </div> : null}
      </Modal>}
    </div>
  );
}
