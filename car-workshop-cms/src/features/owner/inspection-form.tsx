"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, Plus, Trash2 } from "lucide-react";
import { ErrorBanner, LoadingBlock } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiJsonRequest } from "@/lib/api/client";
import { useApiQuery } from "@/lib/api/use-api-query";
import { errorText } from "@/lib/utils/format";
import type { ApiListResponse, ApiResourceResponse } from "@/types/api";
import type { InspectionResult, OwnerComplaint } from "./types";

type ReviewDraft = { result: "resolved" | "unresolved" | ""; notes: string };

/**
 * Owner inspection of a READY_FOR_INSPECTION repair order.
 * Every complaint awaiting re-inspection must be reviewed; the result (satisfied / not satisfied) is decided by the API.
 */
export function InspectionForm({ repairOrder, onClose, onDone }: {
  repairOrder: { id: number; code: string };
  onClose: () => void;
  onDone: (result: InspectionResult) => void;
}) {
  const complaints = useApiQuery<ApiListResponse<OwnerComplaint>>(`/owner/repair-orders/${repairOrder.id}/complaints`);
  const toReview = (complaints.data?.data ?? []).filter((complaint) => complaint.status === "awaiting_reinspection");

  const [reviews, setReviews] = useState<Record<number, ReviewDraft>>({});
  const [newComplaints, setNewComplaints] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const reviewFor = (id: number): ReviewDraft => reviews[id] ?? { result: "", notes: "" };
  const updateReview = (id: number, patch: Partial<ReviewDraft>) => setReviews((current) => ({ ...current, [id]: { ...reviewFor(id), ...patch } }));
  const filledComplaints = newComplaints.map((text) => text.trim()).filter(Boolean);
  const missingReview = toReview.some((complaint) => reviewFor(complaint.id).result === "");
  const expectedSatisfied = !toReview.some((complaint) => reviewFor(complaint.id).result === "unresolved") && filledComplaints.length === 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (missingReview) { setError("Please mark every previous complaint as resolved or unresolved."); return; }
    if (newComplaints.some((text) => text.trim().length > 0 && text.trim().length < 3)) { setError("Each new complaint needs at least 3 characters."); return; }
    setSubmitting(true);
    setError("");
    try {
      const response = await apiJsonRequest<ApiResourceResponse<InspectionResult>>(`/owner/repair-orders/${repairOrder.id}/inspections`, "POST", {
        notes: notes.trim() || null,
        complaint_reviews: toReview.map((complaint) => ({
          complaint_id: complaint.id,
          result: reviewFor(complaint.id).result,
          notes: reviewFor(complaint.id).notes.trim() || null,
        })),
        new_complaints: filledComplaints.map((description) => ({ description })),
      });
      onDone(response.data);
    } catch (submitError) {
      setError(errorText(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={`Inspect ${repairOrder.code}`} description="Check your vehicle and tell us whether every issue has been fixed." onClose={onClose} wide>
      {complaints.loading && !complaints.data ? <LoadingBlock label="Loading complaints…" /> : (
        <form onSubmit={submit} className="space-y-6">
          {complaints.error && <ErrorBanner message={complaints.error} onRetry={complaints.reload} />}

          {toReview.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-800">Previous complaints</h3>
              <p className="text-sm text-slate-500">The workshop reworked these issues. Is each one fixed now?</p>
              {toReview.map((complaint) => {
                const review = reviewFor(complaint.id);
                return (
                  <fieldset key={complaint.id} className="rounded-xl border border-slate-200 p-4">
                    <legend className="sr-only">{complaint.complaint_code}</legend>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">{complaint.complaint_code}</p>
                      <StatusBadge status={complaint.status} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{complaint.description}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(["resolved", "unresolved"] as const).map((value) => (
                        <label key={value} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-medium ${review.result === value ? (value === "resolved" ? "border-green-500 bg-green-50 text-green-700" : "border-rose-500 bg-rose-50 text-rose-700") : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                          <input type="radio" className="sr-only" name={`review-${complaint.id}`} value={value} checked={review.result === value} onChange={() => updateReview(complaint.id, { result: value })} />
                          {value === "resolved" ? "Fixed" : "Still a problem"}
                        </label>
                      ))}
                    </div>
                    <textarea value={review.notes} onChange={(event) => updateReview(complaint.id, { notes: event.target.value })} rows={2} maxLength={5000} placeholder="Notes (optional)" className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500" />
                  </fieldset>
                );
              })}
            </section>
          )}

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">New complaints</h3>
              <button type="button" onClick={() => setNewComplaints((current) => [...current, ""])} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-blue-600 hover:bg-blue-50"><Plus size={16} />Add complaint</button>
            </div>
            {newComplaints.length === 0 && <p className="text-sm text-slate-500">Found a new or remaining problem? Add a complaint so the workshop can rework it.</p>}
            {newComplaints.map((text, index) => (
              <div key={index} className="flex gap-2">
                <textarea value={text} onChange={(event) => setNewComplaints((current) => current.map((value, position) => position === index ? event.target.value : value))} rows={2} maxLength={5000} placeholder="Describe the problem" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500" />
                <button type="button" aria-label="Remove complaint" onClick={() => setNewComplaints((current) => current.filter((_, position) => position !== index))} className="self-start rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={16} /></button>
              </div>
            ))}
          </section>

          <label className="block">
            <span className="text-sm font-semibold text-slate-800">Inspection notes</span>
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} maxLength={5000} placeholder="Optional" className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500" />
          </label>

          <div className={`rounded-xl px-4 py-3 text-sm ${expectedSatisfied ? "bg-green-50 text-green-800" : "bg-orange-50 text-orange-800"}`}>
            {expectedSatisfied
              ? "Expected result: Satisfied — the repair order will be completed and your invoice issued."
              : "Expected result: Not satisfied — the repair order goes back to the workshop for rework."}
          </div>

          {error && <ErrorBanner message={error} />}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" disabled={submitting || Boolean(complaints.error)} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
              {submitting && <LoaderCircle size={16} className="animate-spin" />}Submit inspection
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
