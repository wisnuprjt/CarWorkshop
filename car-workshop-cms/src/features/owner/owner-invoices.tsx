"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateLabel, dateTimeLabel, money } from "@/lib/utils/format";
import type { ApiListResponse, ApiResourceResponse } from "@/types/api";
import type { OwnerInvoice } from "./types";

export function OwnerInvoices() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedId = Number(searchParams.get("id")) || null;
  const [page, setPage] = useState(1);
  const list = useApiQuery<ApiListResponse<OwnerInvoice>>(`/owner/invoices?page=${page}&per_page=10`, { live: true });
  const rows = list.data?.data ?? [];
  const lastPage = list.data?.meta?.last_page ?? 1;
  const select = (id: number | null) => router.replace(id === null ? pathname : `${pathname}?id=${id}`, { scroll: false });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Customer portal" title="My Invoices" description="Invoices are issued automatically when you accept a completed repair." />
      {list.error && <ErrorBanner message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data ? <LoadingBlock label="Loading invoices…" /> : rows.length === 0 ? (
        <EmptyState icon={FileText} title="No invoices yet" description="Your first invoice appears after a repair passes your inspection." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500">
              <tr><th className="px-4 py-3 font-medium">Invoice</th><th className="px-4 py-3 font-medium">Repair order</th><th className="px-4 py-3 font-medium">Vehicle</th><th className="px-4 py-3 font-medium">Issued</th><th className="px-4 py-3 text-right font-medium">Total</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((invoice) => (
                <tr key={invoice.id} onClick={() => select(invoice.id)} className="cursor-pointer hover:bg-slate-50">
                  <td className="px-4 py-3"><button type="button" className="font-semibold text-blue-600 hover:underline">{invoice.invoice_number}</button></td>
                  <td className="px-4 py-3 text-slate-700">{invoice.repair_order?.code ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-700">{invoice.repair_order?.vehicle?.license_plate ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{dateLabel(invoice.issued_at)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">{money(invoice.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lastPage > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 disabled:opacity-40"><ChevronLeft size={16} />Previous</button>
          <span>Page {page} of {lastPage}</span>
          <button type="button" disabled={page >= lastPage} onClick={() => setPage((current) => current + 1)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 disabled:opacity-40">Next<ChevronRight size={16} /></button>
        </div>
      )}
      {selectedId !== null && <InvoiceDetail key={selectedId} id={selectedId} onClose={() => select(null)} />}
    </div>
  );
}

function InvoiceDetail({ id, onClose }: { id: number; onClose: () => void }) {
  const detail = useApiQuery<ApiResourceResponse<OwnerInvoice>>(`/owner/invoices/${id}`, { live: true });
  const invoice = detail.data?.data;

  return (
    <Modal title={invoice ? invoice.invoice_number : "Invoice"} description={invoice ? `Issued ${dateTimeLabel(invoice.issued_at)}` : undefined} onClose={onClose} wide>
      {detail.loading && !invoice ? <LoadingBlock /> : !invoice ? <ErrorBanner message={detail.error || "Invoice not found."} onRetry={detail.reload} /> : (
        <div className="space-y-5">
          <div className="grid gap-4 text-sm sm:grid-cols-3">
            <div><p className="text-xs text-slate-500">Status</p><div className="mt-1"><StatusBadge status={invoice.status} /></div></div>
            <div>
              <p className="text-xs text-slate-500">Repair order</p>
              {invoice.repair_order ? <Link href={`/owner/repair-orders?id=${invoice.repair_order.id}`} className="mt-1 block font-semibold text-blue-600 hover:underline">{invoice.repair_order.code}</Link> : <p className="mt-1">—</p>}
            </div>
            <div>
              <p className="text-xs text-slate-500">Vehicle</p>
              <p className="mt-1 font-medium text-slate-800">{invoice.repair_order?.vehicle ? `${invoice.repair_order.vehicle.license_plate} · ${invoice.repair_order.vehicle.brand} ${invoice.repair_order.vehicle.model}` : "—"}</p>
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr><th className="px-3 py-2 font-medium">Description</th><th className="px-3 py-2 text-right font-medium">Unit price</th><th className="px-3 py-2 text-right font-medium">Qty</th><th className="px-3 py-2 text-right font-medium">Line total</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(invoice.items ?? []).map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2 text-slate-800">{item.description}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{money(item.unit_price)}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{item.quantity}</td>
                    <td className="px-3 py-2 text-right font-medium text-slate-800">{money(item.line_total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50">
                <tr><td colSpan={3} className="px-3 py-2 text-right text-slate-600">Subtotal</td><td className="px-3 py-2 text-right text-slate-800">{money(invoice.subtotal)}</td></tr>
                <tr><td colSpan={3} className="px-3 py-2 text-right font-semibold text-slate-700">Total</td><td className="px-3 py-2 text-right text-base font-semibold text-slate-950">{money(invoice.total)}</td></tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}
