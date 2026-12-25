"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, LoaderCircle, Play, Wrench } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader, SuccessBanner } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { apiJsonRequest } from "@/lib/api/client";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateTimeLabel, errorText, humanize } from "@/lib/utils/format";
import type { ApiListResponse } from "@/types/api";
import { currentAssignment, type AssignmentStatus, type MechanicJob } from "./types";

type Tab = "active" | "done" | "all";
const TABS: { value: Tab; label: string; matches: (status?: AssignmentStatus) => boolean }[] = [
  { value: "active", label: "To do", matches: (status) => status === "assigned" || status === "in_progress" },
  { value: "done", label: "Completed", matches: (status) => status === "done" },
  { value: "all", label: "All", matches: () => true },
];

/** Jobs assigned to the signed-in mechanic. Tabs filter by the mechanic's own assignment, not the shared job status. */
export function MechanicJobs() {
  const jobs = useApiQuery<ApiListResponse<MechanicJob>>("/mechanic/jobs?per_page=100", { live: true });
  const [tab, setTab] = useState<Tab>("active");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [completing, setCompleting] = useState<MechanicJob | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const all = jobs.data?.data ?? [];
  const active = TABS.find((item) => item.value === tab) ?? TABS[0];
  const rows = all.filter((job) => active.matches(currentAssignment(job)?.status));

  async function start(job: MechanicJob) {
    const assignment = currentAssignment(job);
    if (!assignment) return;
    setBusyId(assignment.id);
    setActionError("");
    setMessage("");
    try {
      await apiJsonRequest(`/mechanic/job-assignments/${assignment.id}/start`, "POST");
      setMessage(`Started ${job.job_code}. Good luck!`);
      jobs.reload();
    } catch (error) {
      setActionError(errorText(error));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Mechanic portal" title="My Jobs" description="Start the jobs assigned to you and mark them complete when finished." />
      {message && <SuccessBanner message={message} />}
      {actionError && <ErrorBanner message={actionError} />}
      {jobs.error && <ErrorBanner message={jobs.error} onRetry={jobs.reload} />}

      <div role="tablist" className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {TABS.map((item) => {
          const count = all.filter((job) => item.matches(currentAssignment(job)?.status)).length;
          return (
            <button key={item.value} type="button" role="tab" aria-selected={tab === item.value} onClick={() => setTab(item.value)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === item.value ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`}>
              {item.label} <span className="ml-1 opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {jobs.loading && !jobs.data ? <LoadingBlock label="Loading your jobs…" /> : rows.length === 0 ? (
        <EmptyState icon={Wrench} title={tab === "active" ? "No jobs to do" : "No jobs here"} description={tab === "active" ? "New assignments from the admin will appear here." : "Nothing matches this tab yet."} />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {rows.map((job) => {
            const assignment = currentAssignment(job);
            const vehicle = job.repair_order?.vehicle;
            return (
              <li key={job.id} className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm ${job.job_type === "rework" ? "border-orange-200" : "border-slate-200"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{job.job_code} · {humanize(job.job_type)}</p>
                    <p className="mt-0.5 font-semibold text-slate-900">{job.title}</p>
                  </div>
                  {assignment && <StatusBadge status={assignment.status} />}
                </div>
                <div className="mt-3 flex items-center gap-3">
                  {vehicle && <VehicleIllustration vehicle={vehicle} size="md" />}
                  <div className="min-w-0">
                    <p className="text-sm text-slate-600">{job.repair_order?.code}{vehicle ? ` · ${vehicle.brand} ${vehicle.model} · ${vehicle.license_plate}` : ""}</p>
                    {vehicle && <p className="mt-0.5 text-xs text-slate-500">{[vehicle.production_year, vehicle.color].filter(Boolean).join(" · ") || "Year and colour not recorded"}</p>}
                    {job.repair_order?.status && <p className="mt-1 text-xs text-slate-500">Repair Order status: {humanize(job.repair_order.status)}</p>}
                  </div>
                </div>
                {job.description && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{job.description}</p>}
                {job.complaint && (
                  <div className="mt-3 rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-900">
                    <p className="text-xs font-semibold">Customer complaint {job.complaint.complaint_code}</p>
                    <p className="mt-0.5">{job.complaint.description}</p>
                  </div>
                )}
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
                  <div><dt>Assigned</dt><dd className="text-slate-700">{dateTimeLabel(assignment?.assigned_at)}</dd></div>
                  <div><dt>Job status</dt><dd className="text-slate-700">{humanize(job.status)}</dd></div>
                  {assignment?.started_at && <div><dt>Started</dt><dd className="text-slate-700">{dateTimeLabel(assignment.started_at)}</dd></div>}
                  {assignment?.completed_at && <div><dt>Completed</dt><dd className="text-slate-700">{dateTimeLabel(assignment.completed_at)}</dd></div>}
                </dl>
                <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-4">
                  {assignment?.status === "assigned" && (
                    <button type="button" disabled={busyId === assignment.id} onClick={() => void start(job)} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
                      {busyId === assignment.id ? <LoaderCircle size={16} className="animate-spin" /> : <Play size={16} />}Start job
                    </button>
                  )}
                  {assignment?.status === "in_progress" && (
                    <button type="button" onClick={() => { setActionError(""); setMessage(""); setCompleting(job); }} className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700">
                      <CheckCircle2 size={16} />Mark complete
                    </button>
                  )}
                  {assignment?.status === "done" && <p className="text-sm text-green-700">You completed this assignment.</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {completing && (
        <CompleteDialog
          job={completing}
          onClose={() => setCompleting(null)}
          onDone={() => { setMessage(`Completed your part of ${completing.job_code}.`); setCompleting(null); jobs.reload(); }}
        />
      )}
    </div>
  );
}

function CompleteDialog({ job, onClose, onDone }: { job: MechanicJob; onClose: () => void; onDone: () => void }) {
  const assignment = currentAssignment(job);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!assignment) return;
    setSubmitting(true);
    setError("");
    try {
      await apiJsonRequest(`/mechanic/job-assignments/${assignment.id}/complete`, "POST", { notes: notes.trim() || null });
      onDone();
    } catch (submitError) {
      setError(errorText(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={`Complete ${job.job_code}`} description={job.title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Work notes (optional)</span>
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} maxLength={2000} placeholder="What did you do or replace?" className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500" />
        </label>
        <p className="text-xs text-slate-500">The job is marked done once every assigned mechanic has completed their part.</p>
        {error && <ErrorBanner message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
          <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60">
            {submitting && <LoaderCircle size={16} className="animate-spin" />}Mark complete
          </button>
        </div>
      </form>
    </Modal>
  );
}
