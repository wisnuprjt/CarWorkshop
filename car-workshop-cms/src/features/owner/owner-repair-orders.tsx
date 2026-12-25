"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, ClipboardCheck, LoaderCircle, X } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader, SuccessBanner } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { VehicleProfile } from "@/components/vehicles/vehicle-profile";
import { apiJsonRequest } from "@/lib/api/client";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateLabel, dateTimeLabel, errorText, humanize, money } from "@/lib/utils/format";
import type { ApiListResponse, ApiResourceResponse } from "@/types/api";
import { InspectionForm } from "./inspection-form";
import type { InspectionResult, OwnerRepairOrder, RepairOrderStatus } from "./types";

const STATUS_FILTERS: RepairOrderStatus[] = [
  "pending_diagnosis", "awaiting_approval", "approved", "in_progress", "ready_for_inspection",
  "rework_required", "completed", "rejected", "cancelled",
];

export function OwnerRepairOrders() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedId = Number(searchParams.get("id")) || null;
  const [statusFilter, setStatusFilter] = useState<RepairOrderStatus | "all">("all");
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ page: String(page), per_page: "10" });
  if (statusFilter !== "all") params.set("status", statusFilter);
  const list = useApiQuery<ApiListResponse<OwnerRepairOrder>>(`/owner/repair-orders?${params.toString()}`, { live: true });
  const rows = list.data?.data ?? [];
  const lastPage = list.data?.meta?.last_page ?? 1;

  const select = (id: number | null) => router.replace(id === null ? pathname : `${pathname}?id=${id}`, { scroll: false });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Customer portal" title="Repair History" description="Follow each repair order, review proposals and inspect finished work." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="space-y-3">
          <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as RepairOrderStatus | "all"); setPage(1); }} aria-label="Filter by status" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="all">All statuses</option>
            {STATUS_FILTERS.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}
          </select>
          {list.error && <ErrorBanner message={list.error} onRetry={list.reload} />}
          {list.loading && !list.data ? <LoadingBlock /> : rows.length === 0 ? (
            <EmptyState title="No repair orders" description="Nothing matches this filter yet." />
          ) : (
            <ul className="space-y-2">
              {rows.map((order) => (
                <li key={order.id}>
                  <button type="button" onClick={() => select(order.id)} className={`w-full rounded-2xl border bg-white p-4 text-left transition hover:border-blue-200 ${selectedId === order.id ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"}`}>
                    <div className="flex items-start gap-3">
                      {order.vehicle && <VehicleIllustration vehicle={order.vehicle} size="sm" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{order.code}</p>
                          <StatusBadge status={order.status} />
                        </div>
                        <p className="mt-1 text-sm text-slate-600">{order.vehicle ? `${order.vehicle.brand} ${order.vehicle.model} · ${order.vehicle.license_plate}` : "—"}</p>
                        <p className="mt-1 text-xs text-slate-500">Received {dateLabel(order.received_at)}{order.proposal_total && Number(order.proposal_total) > 0 ? ` · ${money(order.proposal_total)}` : ""}</p>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {lastPage > 1 && (
            <div className="flex items-center justify-between text-sm text-slate-600">
              <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 disabled:opacity-40"><ChevronLeft size={16} />Previous</button>
              <span>Page {page} of {lastPage}</span>
              <button type="button" disabled={page >= lastPage} onClick={() => setPage((current) => current + 1)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 disabled:opacity-40">Next<ChevronRight size={16} /></button>
            </div>
          )}
        </section>

        <section>
          {selectedId === null ? (
            <EmptyState icon={ClipboardCheck} title="Select a repair order" description="Choose a repair order to see its proposal, progress and history." />
          ) : (
            <RepairOrderDetail key={selectedId} id={selectedId} onClose={() => select(null)} onChanged={list.reload} />
          )}
        </section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {children}
    </div>
  );
}

function RepairOrderDetail({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const detail = useApiQuery<ApiResourceResponse<OwnerRepairOrder>>(`/owner/repair-orders/${id}`, { live: true });
  const [dialog, setDialog] = useState<"approve" | "reject" | "inspect" | null>(null);
  const [success, setSuccess] = useState<ReactNode>(null);
  const order = detail.data?.data;

  const afterChange = (message: ReactNode) => { setDialog(null); setSuccess(message); detail.reload(); onChanged(); };

  function inspectionMessage(result: InspectionResult): ReactNode {
    if (result.inspection.result === "satisfied") {
      return (
        <>Inspection recorded: satisfied. The repair order is completed{result.invoice && (
          <> and invoice <Link href={`/owner/invoices?id=${result.invoice.id}`} className="font-semibold underline">{result.invoice.invoice_number}</Link> has been issued</>
        )}.</>
      );
    }
    return "Inspection recorded: not satisfied. Your complaints were sent to the workshop for rework.";
  }

  if (detail.loading && !order) return <LoadingBlock label="Loading repair order…" />;
  if (!order) return <ErrorBanner message={detail.error || "Repair order not found."} onRetry={detail.reload} />;

  const items = order.repair_items ?? [];
  const histories = order.status_histories ?? [];

  return (
    <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-950">{order.code}</h2>
            <StatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-xs text-slate-500">Received {dateTimeLabel(order.received_at)}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close detail" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
      </header>

      {order.vehicle && <VehicleProfile vehicle={order.vehicle} details={[{ label: "Repair Order", value: order.code }]} />}

      {success && <SuccessBanner message={success} />}
      {detail.error && <ErrorBanner message={detail.error} onRetry={detail.reload} />}

      {order.status === "awaiting_approval" && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-amber-900">The workshop submitted a service proposal. Approve it to start the repair, or reject it.</p>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => setDialog("reject")} className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Reject</button>
            <button type="button" onClick={() => setDialog("approve")} className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"><Check size={16} />Approve</button>
          </div>
        </div>
      )}
      {order.status === "ready_for_inspection" && (
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-emerald-900">All work is finished. Please inspect your vehicle.</p>
          <button type="button" onClick={() => setDialog("inspect")} className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Start inspection</button>
        </div>
      )}

      {order.diagnosis && <Section title="Diagnosis"><p className="whitespace-pre-line text-sm text-slate-700">{order.diagnosis}</p></Section>}

      <Section title="Service proposal">
        {items.length === 0 ? <p className="text-sm text-slate-500">The workshop has not added services yet.</p> : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr><th className="px-3 py-2 font-medium">Service</th><th className="px-3 py-2 text-right font-medium">Price</th><th className="px-3 py-2 text-right font-medium">Qty</th><th className="px-3 py-2 text-right font-medium">Subtotal</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2"><p className="font-medium text-slate-800">{item.service_name}</p>{item.notes && <p className="text-xs text-slate-500">{item.notes}</p>}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{money(item.unit_price)}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{item.quantity}</td>
                    <td className="px-3 py-2 text-right font-medium text-slate-800">{money(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="bg-slate-50"><td colSpan={3} className="px-3 py-2 text-right font-semibold text-slate-700">Total</td><td className="px-3 py-2 text-right font-semibold text-slate-950">{money(order.proposal_total)}</td></tr></tfoot>
            </table>
          </div>
        )}
      </Section>

      {(order.jobs?.length ?? 0) > 0 && (
        <Section title="Work progress">
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {order.jobs?.map((job) => (
              <li key={job.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <div><p className="font-medium text-slate-800">{job.title}</p><p className="text-xs text-slate-500">{job.job_code} · {humanize(job.job_type)}</p></div>
                <StatusBadge status={job.status} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(order.complaints?.length ?? 0) > 0 && (
        <Section title="Complaints">
          <ul className="space-y-2">
            {order.complaints?.map((complaint) => (
              <li key={complaint.id} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2"><p className="font-medium text-slate-800">{complaint.complaint_code}</p><StatusBadge status={complaint.status} /></div>
                <p className="mt-1 text-slate-600">{complaint.description}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {(order.inspections?.length ?? 0) > 0 && (
        <Section title="Inspections">
          <ul className="space-y-1 text-sm">
            {order.inspections?.map((inspection) => (
              <li key={inspection.id} className="flex items-center justify-between gap-2"><span className="text-slate-600">{dateTimeLabel(inspection.inspected_at)}</span><StatusBadge status={inspection.result} /></li>
            ))}
          </ul>
          <Link href={`/owner/inspections?repair_order=${order.id}`} className="text-sm font-medium text-blue-600 hover:underline">See inspection details</Link>
        </Section>
      )}

      {histories.length > 0 && (
        <Section title="Timeline">
          <ol className="relative space-y-4 border-l border-slate-200 pl-5">
            {histories.map((history) => (
              <li key={history.id} className="relative">
                <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-blue-500" />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {history.to_status && <StatusBadge status={history.to_status} />}
                  <span className="text-xs text-slate-500">{dateTimeLabel(history.changed_at)}{history.changed_by ? ` · ${history.changed_by.name}` : ""}</span>
                </div>
                {history.notes && <p className="mt-1 text-sm text-slate-600">{history.notes}</p>}
              </li>
            ))}
          </ol>
        </Section>
      )}

      {dialog === "approve" && <DecisionDialog mode="approve" order={order} onClose={() => setDialog(null)} onDone={() => afterChange("Proposal approved. The workshop will start working on your vehicle.")} />}
      {dialog === "reject" && <DecisionDialog mode="reject" order={order} onClose={() => setDialog(null)} onDone={() => afterChange("Proposal rejected. The repair order is closed.")} />}
      {dialog === "inspect" && <InspectionForm repairOrder={order} onClose={() => setDialog(null)} onDone={(result) => afterChange(inspectionMessage(result))} />}
    </article>
  );
}

function DecisionDialog({ mode, order, onClose, onDone }: { mode: "approve" | "reject"; order: OwnerRepairOrder; onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const isReject = mode === "reject";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (isReject && text.trim().length < 3) { setError("Please give a reason of at least 3 characters."); return; }
    setSubmitting(true);
    setError("");
    try {
      await apiJsonRequest(`/owner/repair-orders/${order.id}/${mode}`, "POST", isReject ? { reason: text.trim() } : { notes: text.trim() || null });
      onDone();
    } catch (submitError) {
      setError(errorText(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={isReject ? `Reject proposal ${order.code}` : `Approve proposal ${order.code}`} description={`Proposal total ${money(order.proposal_total)}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">{isReject ? "Reason" : "Notes (optional)"}</span>
          <textarea value={text} onChange={(event) => setText(event.target.value)} rows={3} maxLength={2000} required={isReject} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500" />
        </label>
        {isReject && <p className="text-xs text-slate-500">Rejecting closes this repair order. No work will be done.</p>}
        {error && <ErrorBanner message={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
          <button type="submit" disabled={submitting} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${isReject ? "bg-rose-600 hover:bg-rose-700" : "bg-slate-900 hover:bg-slate-800"}`}>
            {submitting && <LoaderCircle size={16} className="animate-spin" />}{isReject ? "Reject proposal" : "Approve proposal"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
