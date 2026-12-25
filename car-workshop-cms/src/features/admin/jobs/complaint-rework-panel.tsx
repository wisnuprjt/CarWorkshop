"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, LoaderCircle, Plus, ShieldAlert } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiJsonRequest, apiRequest } from "@/lib/api/client";
import { errorText, humanize } from "@/lib/utils/format";
import type { ApiListResponse } from "@/types/api";
import type { JobRecord, RepairOrderComplaint } from "./types";

type QueueOrder = {
  id: number;
  code: string;
  status: string;
  vehicle?: { license_plate: string; brand: string; model: string; owner?: { name: string } | null } | null;
  complaints?: RepairOrderComplaint[];
};

type QueueItem = { complaint: RepairOrderComplaint; order: QueueOrder; reason: string };

/**
 * Complaints that need a Rework Job, mirroring the API rule (open or awaiting re-inspection,
 * on an order in the rework cycle). A Complaint awaiting re-inspection only needs new work
 * after the Owner marked it unresolved, which puts the order back in rework_required.
 */
function buildQueue(orders: QueueOrder[]): QueueItem[] {
  return orders.flatMap((order) => (order.complaints ?? []).flatMap((complaint): QueueItem[] => {
    if (complaint.status === "open") return [{ complaint, order, reason: "New complaint from the Car Owner" }];
    if (complaint.status === "awaiting_reinspection" && order.status === "rework_required") {
      return [{ complaint, order, reason: "Still a problem after re-inspection" }];
    }
    return [];
  }));
}

/** Lists Complaints waiting for rework and creates Rework Jobs for them. */
export function ComplaintReworkPanel({ refreshKey, onCreated }: { refreshKey: number; onCreated: () => void }) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reworkJobs, setReworkJobs] = useState<JobRecord[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    // Rework Jobs can only be created while the order requires rework or is in progress.
    Promise.all(["rework_required", "in_progress"].map((status) =>
      apiRequest<ApiListResponse<QueueOrder>>(`/admin/repair-orders?status=${status}&per_page=100`)))
      .then((responses) => {
        if (cancelled) return;
        const items = buildQueue(responses.flatMap((response) => response.data ?? []));
        setQueue(items);
        setSelectedId((current) => (items.some((item) => item.complaint.id === current) ? current : null));
        setError("");
      })
      .catch((loadError: unknown) => { if (!cancelled) setError(errorText(loadError)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [refreshKey]);

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    apiRequest<ApiListResponse<JobRecord>>(`/admin/complaints/${selectedId}/rework-jobs`)
      .then((response) => { if (!cancelled) setReworkJobs(response.data ?? []); })
      .catch((loadError: unknown) => { if (!cancelled) setFormError(errorText(loadError)); });
    return () => { cancelled = true; };
  }, [selectedId, refreshKey]);

  const selected = queue.find((item) => item.complaint.id === selectedId) ?? null;

  function select(id: number) {
    setSelectedId(id);
    setReworkJobs([]);
    setFormError("");
    setNotice("");
  }

  async function createReworkJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !title.trim()) return;
    setSaving(true);
    setFormError("");
    try {
      await apiJsonRequest(`/admin/complaints/${selected.complaint.id}/rework-jobs`, "POST", {
        jobs: [{ title: title.trim(), description: description.trim() || null }],
      });
      setNotice(`Rework Job created for ${selected.complaint.complaint_code} (${selected.order.code}). Assign a mechanic to it from the Jobs table above.`);
      setTitle("");
      setDescription("");
      setSelectedId(null);
      onCreated();
    } catch (saveError) {
      setFormError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><ShieldAlert size={19} /></div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Complaint Rework Jobs</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">Complaints from Car Owner inspections appear here automatically. Select one to create its Rework Job.</p>
          </div>
        </div>
        {queue.length > 0 && <span className="shrink-0 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">{queue.length} waiting</span>}
      </div>

      {notice && <div role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={17} className="mt-0.5 shrink-0" />{notice}</div>}
      {error && <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <p className="mt-4 rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500"><LoaderCircle size={16} className="mr-2 inline animate-spin" />Loading complaints...</p>
      ) : queue.length === 0 ? (
        <p className="mt-4 rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">No complaints are waiting for rework.</p>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {queue.map(({ complaint, order, reason }) => (
            <button key={complaint.id} type="button" onClick={() => select(complaint.id)} className={`rounded-xl border p-3 text-left transition ${selectedId === complaint.id ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-white hover:border-blue-200"}`}>
              <span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-slate-800">{complaint.complaint_code}</span><StatusBadge status={complaint.status} /></span>
              <span className="mt-1 block text-sm text-slate-700">{complaint.description}</span>
              <span className="mt-2 block text-xs text-slate-500">
                {order.code} · {humanize(order.status)}
                {order.vehicle && <> · {order.vehicle.brand} {order.vehicle.model} {order.vehicle.license_plate}</>}
                {order.vehicle?.owner && <> · {order.vehicle.owner.name}</>}
              </span>
              <span className="mt-1 block text-xs font-medium text-orange-700">{reason}</span>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="rounded-xl border border-slate-200 p-4">
            <h3 className="text-sm font-semibold text-slate-900">Create Rework Job for {selected.complaint.complaint_code}</h3>
            <form onSubmit={(event) => void createReworkJob(event)} className="mt-3 space-y-3">
              <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Job title *</span><input required maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Re-tighten rear wheel bolts" className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" /></label>
              <label className="block"><span className="mb-1 block text-xs font-medium text-slate-600">Description</span><textarea rows={3} maxLength={10000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the corrective work..." className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" /></label>
              {formError && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">{formError}</div>}
              <button type="submit" disabled={saving || !title.trim()} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50">{saving ? <LoaderCircle size={14} className="animate-spin" /> : <Plus size={14} />} Create Rework Job</button>
            </form>
          </div>
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-slate-900">Earlier Rework Jobs</h3><span className="text-xs text-slate-500">{reworkJobs.length} records</span></div>
            <div className="mt-3 space-y-2">
              {reworkJobs.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">No Rework Jobs have been created for this Complaint yet.</p> : reworkJobs.map((job) => (
                <div key={job.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-3"><div className="min-w-0"><p className="text-xs font-semibold text-slate-800">{job.job_code}</p><p className="mt-1 text-sm text-slate-700">{job.title}</p></div><StatusBadge status={job.status} /></div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
