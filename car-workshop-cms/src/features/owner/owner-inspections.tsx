"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ClipboardCheck, SearchCheck } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader, SuccessBanner } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateLabel, dateTimeLabel } from "@/lib/utils/format";
import type { ApiListResponse } from "@/types/api";
import { InspectionForm } from "./inspection-form";
import type { InspectionResult, OwnerComplaint, OwnerInspection, OwnerRepairOrder, RepairOrderStatus } from "./types";

/** Repair orders that can have inspection history (an inspection only happens after work started). */
const INSPECTABLE_HISTORY: RepairOrderStatus[] = ["in_progress", "ready_for_inspection", "rework_required", "completed"];

export function OwnerInspections() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const historyId = Number(searchParams.get("repair_order")) || null;
  const orders = useApiQuery<ApiListResponse<OwnerRepairOrder>>("/owner/repair-orders?per_page=100", { live: true });
  const [inspecting, setInspecting] = useState<OwnerRepairOrder | null>(null);
  const [success, setSuccess] = useState<ReactNode>(null);

  const all = orders.data?.data ?? [];
  const waiting = all.filter((order) => order.status === "ready_for_inspection");
  const historyOptions = all.filter((order) => INSPECTABLE_HISTORY.includes(order.status));
  const showHistory = (id: number | null) => router.replace(id === null ? pathname : `${pathname}?repair_order=${id}`, { scroll: false });

  function handleDone(result: InspectionResult) {
    setInspecting(null);
    setSuccess(result.inspection.result === "satisfied" ? (
      <>{result.repair_order.code} is completed.{result.invoice && <> Invoice <Link href={`/owner/invoices?id=${result.invoice.id}`} className="font-semibold underline">{result.invoice.invoice_number}</Link> has been issued.</>}</>
    ) : `${result.repair_order.code} was sent back to the workshop for rework.`);
    orders.reload();
    showHistory(result.repair_order.id);
  }

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Customer portal" title="Inspections" description="Inspect finished repairs and review your past inspection results." />
      {success && <SuccessBanner message={success} />}
      {orders.error && <ErrorBanner message={orders.error} onRetry={orders.reload} />}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-800">Waiting for your inspection</h2>
        {orders.loading && !orders.data ? <LoadingBlock /> : waiting.length === 0 ? (
          <EmptyState icon={SearchCheck} title="Nothing to inspect" description="When the workshop finishes a repair, it will appear here." />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {waiting.map((order) => (
              <li key={order.id} className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2"><p className="font-semibold text-slate-900">{order.code}</p><StatusBadge status={order.status} /></div>
                <p className="mt-1 text-sm text-slate-600">{order.vehicle ? `${order.vehicle.brand} ${order.vehicle.model} · ${order.vehicle.license_plate}` : "—"}</p>
                <p className="mt-1 text-xs text-slate-500">Received {dateLabel(order.received_at)}</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setInspecting(order)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Start inspection</button>
                  <Link href={`/owner/repair-orders?id=${order.id}`} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">View details</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-slate-800">Inspection history</h2>
          <select value={historyId ?? ""} onChange={(event) => showHistory(Number(event.target.value) || null)} aria-label="Choose repair order" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm sm:w-80">
            <option value="">Choose a repair order…</option>
            {historyOptions.map((order) => <option key={order.id} value={order.id}>{order.code} · {order.vehicle?.license_plate}</option>)}
          </select>
        </div>
        {historyId === null
          ? <EmptyState icon={ClipboardCheck} title="Choose a repair order" description="Pick a repair order to see every inspection and complaint review." />
          : <InspectionHistory key={historyId} repairOrderId={historyId} />}
      </section>

      {inspecting && <InspectionForm repairOrder={inspecting} onClose={() => setInspecting(null)} onDone={handleDone} />}
    </div>
  );
}

function InspectionHistory({ repairOrderId }: { repairOrderId: number }) {
  const inspections = useApiQuery<ApiListResponse<OwnerInspection>>(`/owner/repair-orders/${repairOrderId}/inspections`, { live: true });
  const complaints = useApiQuery<ApiListResponse<OwnerComplaint>>(`/owner/repair-orders/${repairOrderId}/complaints`, { live: true });
  const complaintById = new Map((complaints.data?.data ?? []).map((complaint) => [complaint.id, complaint]));
  const rows = inspections.data?.data ?? [];
  const error = inspections.error || complaints.error;

  if ((inspections.loading && !inspections.data) || (complaints.loading && !complaints.data)) return <LoadingBlock label="Loading inspection history…" />;
  if (error) return <ErrorBanner message={error} onRetry={() => { inspections.reload(); complaints.reload(); }} />;
  if (rows.length === 0) return <EmptyState icon={ClipboardCheck} title="No inspections yet" description="This repair order has not been inspected." />;

  return (
    <ol className="space-y-3">
      {rows.map((inspection, index) => (
        <li key={inspection.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">Inspection #{rows.length - index}</p>
            <div className="flex items-center gap-2"><span className="text-xs text-slate-500">{dateTimeLabel(inspection.inspected_at)}</span><StatusBadge status={inspection.result} /></div>
          </div>
          {inspection.notes && <p className="mt-2 text-sm text-slate-600">{inspection.notes}</p>}
          {(inspection.complaint_reviews?.length ?? 0) > 0 && (
            <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100">
              {inspection.complaint_reviews?.map((review) => {
                const complaint = complaintById.get(review.complaint_id);
                return (
                  <li key={review.id} className="px-3 py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-slate-800">{complaint?.complaint_code ?? `Complaint #${review.complaint_id}`}</p>
                      <StatusBadge status={review.result} />
                    </div>
                    {complaint && <p className="mt-0.5 text-slate-600">{complaint.description}</p>}
                    {review.notes && <p className="mt-0.5 text-xs text-slate-500">Note: {review.notes}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
