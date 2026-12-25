"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  LoaderCircle,
  Printer,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/ui/feedback";
import { apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { useLiveRefresh } from "@/lib/api/use-live-refresh";
import type { ApiListResponse, ApiResourceResponse, InvoiceRecord, PaginationMeta } from "@/features/admin/invoices/types";

const INITIAL_META: PaginationMeta = { current_page: 1, per_page: 10, total: 0, last_page: 1 };

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function money(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}

function dateLabel(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

function InvoiceModal({ invoice, onClose }: { invoice: InvoiceRecord; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={`Invoice ${invoice.invoice_number}`} className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="no-print sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-5 py-4"><div><h2 className="text-lg font-semibold text-slate-950">Invoice Details</h2><p className="mt-1 text-sm text-slate-500">Issued invoice · Read-only record</p></div><button type="button" onClick={onClose} aria-label="Close invoice" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18}/></button></div>
        <div className="p-6 sm:p-9" id="invoice-print-area">
          <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2 text-blue-700"><FileText size={23}/><span className="text-sm font-bold uppercase tracking-[0.16em]">Car Workshop</span></div><p className="mt-2 text-xs text-slate-500">Vehicle Repair & Maintenance</p></div><div className="sm:text-right"><p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Invoice</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{invoice.invoice_number}</h1><p className="mt-1 text-sm text-slate-500">Issued {dateLabel(invoice.issued_at)}</p><span className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{invoice.status.toUpperCase()}</span></div></div>
          <div className="grid gap-5 py-6 sm:grid-cols-2"><div><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Bill To</p><p className="mt-2 text-sm font-semibold text-slate-900">{invoice.repair_order?.owner?.name ?? "Customer"}</p><p className="mt-1 text-sm text-slate-500">{invoice.repair_order?.owner?.email ?? "—"}</p></div><div><p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Repair Order & Vehicle</p><p className="mt-2 text-sm font-semibold text-slate-900">{invoice.repair_order?.code ?? "—"}</p><p className="mt-1 text-sm text-slate-500">{invoice.repair_order?.vehicle ? `${invoice.repair_order.vehicle.brand} ${invoice.repair_order.vehicle.model}` : "—"} · {invoice.repair_order?.vehicle?.license_plate ?? "—"}</p></div></div>
          <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[520px] text-left"><thead className="bg-slate-50"><tr>{["Description", "Qty", "Unit Price", "Line Total"].map((heading) => <th key={heading} className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{(invoice.items ?? []).map((item) => <tr key={item.id}><td className="px-4 py-4 text-sm font-medium text-slate-800">{item.description}</td><td className="px-4 py-4 text-sm text-slate-600">{item.quantity}</td><td className="px-4 py-4 text-sm text-slate-600">{money(item.unit_price)}</td><td className="px-4 py-4 text-sm font-semibold text-slate-800">{money(item.line_total)}</td></tr>)}{(!invoice.items || invoice.items.length === 0) && <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">No invoice items were returned.</td></tr>}</tbody></table></div>
          <div className="ml-auto mt-5 max-w-xs space-y-2"><div className="flex justify-between text-sm text-slate-600"><span>Subtotal</span><span>{money(invoice.subtotal)}</span></div><div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-950"><span>Total</span><span>{money(invoice.total)}</span></div></div>
          <p className="mt-9 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-400">This invoice is an issued, read-only record generated by the Car Workshop system after successful repair completion and customer inspection.</p>
        </div>
        <div className="no-print flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4"><button type="button" onClick={onClose} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600">Close</button><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"><Printer size={16}/> Print Invoice</button></div>
      </section>
      <style jsx global>{`@media print { body * { visibility: hidden !important; } #invoice-print-area, #invoice-print-area * { visibility: visible !important; } #invoice-print-area { position: absolute !important; inset: 0 auto auto 0 !important; width: 100% !important; padding: 24px !important; } .no-print { display: none !important; } @page { size: A4; margin: 12mm; } }`}</style>
    </div>
  );
}

export function InvoiceManager() {
  const [rows, setRows] = useState<InvoiceRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(INITIAL_META);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), per_page: "10", status: "issued" });
    apiRequest<ApiListResponse<InvoiceRecord>>(`/admin/invoices?${params.toString()}`)
      .then((response) => {
        if (cancelled) return;
        setRows(response.data ?? []);
        setMeta(response.meta ?? { ...INITIAL_META, current_page: page, total: response.data?.length ?? 0 });
        setPageError("");
      })
      .catch((error: unknown) => { if (!cancelled) { setPageError(errorText(error)); setRows([]); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, refreshKey]);

  // New invoices appear when an Owner completes an inspection.
  useLiveRefresh(() => setRefreshKey((value) => value + 1));

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    apiRequest<ApiResourceResponse<InvoiceRecord>>(`/admin/invoices/${selectedId}`)
      .then((response) => { if (!cancelled) { setSelectedInvoice(response.data); setDetailError(""); } })
      .catch((error: unknown) => { if (!cancelled) setDetailError(errorText(error)); })
      .finally(() => { if (!cancelled) setDetailLoading(false); });
    return () => { cancelled = true; };
  }, [selectedId]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((invoice) => [invoice.invoice_number, invoice.repair_order?.code, invoice.repair_order?.owner?.name, invoice.repair_order?.vehicle?.license_plate]
      .some((value) => value?.toLowerCase().includes(term)));
  }, [rows, search]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Finance" title="Invoices" description="Issued automatically when a car owner accepts the finished repair. Invoices are read-only records; open one to review or print it." action={<button type="button" onClick={() => setRefreshKey((value) => value + 1)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><RefreshCw size={16}/> Refresh</button>} />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]"><label className="relative block"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search current page: invoice, RO, owner, or plate..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"/></label><div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600"><ChevronDown size={15} className="text-slate-400"/> Status: Issued</div></div>
      {pageError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{pageError}<button type="button" onClick={() => setRefreshKey((value) => value + 1)} className="ml-auto font-semibold underline">Retry</button></div>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-slate-900">Issued Invoices</h2><p className="mt-1 text-xs text-slate-500">{meta.total} invoices · Invoice records are read-only.</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Issued only</span></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left"><thead className="bg-slate-50"><tr>{["Invoice", "Repair Order", "Customer", "Vehicle", "Issued", "Total", ""].map((heading) => <th key={heading} className={`${heading === "Total" ? "text-right " : ""}px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500`}>{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{loading ? <tr><td colSpan={7} className="px-5 py-14 text-center text-sm text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={17}/>Loading invoices...</td></tr> : filteredRows.length === 0 ? <tr><td colSpan={7} className="px-5 py-14 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500"><FileText size={19}/></div><p className="mt-3 text-sm font-medium text-slate-700">No issued invoices found</p><p className="mt-1 text-xs text-slate-500">Invoices appear automatically after an Owner completes a successful inspection.</p></td></tr> : filteredRows.map((invoice) => <tr key={invoice.id} className="transition hover:bg-slate-50/70"><td className="px-5 py-4"><p className="whitespace-nowrap font-mono text-sm font-semibold text-slate-800">{invoice.invoice_number}</p><span className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">ISSUED</span></td><td className="whitespace-nowrap px-5 py-4 font-mono text-sm text-slate-700">{invoice.repair_order?.code ?? "—"}</td><td className="px-5 py-4 text-sm text-slate-600">{invoice.repair_order?.owner?.name ?? "—"}</td><td className="px-5 py-4"><p className="whitespace-nowrap text-sm text-slate-700">{invoice.repair_order?.vehicle ? `${invoice.repair_order.vehicle.brand} ${invoice.repair_order.vehicle.model}` : "—"}</p><p className="text-xs text-slate-500">{invoice.repair_order?.vehicle?.license_plate ?? ""}</p></td><td className="whitespace-nowrap px-5 py-4 text-sm text-slate-500">{dateLabel(invoice.issued_at)}</td><td className="whitespace-nowrap px-5 py-4 text-right text-sm font-semibold tabular-nums text-slate-800">{money(invoice.total)}</td><td className="px-5 py-4 text-right"><button type="button" onClick={() => { setSelectedInvoice(null); setDetailError(""); setDetailLoading(true); setSelectedId(invoice.id); }} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">View <ArrowRight size={14}/></button></td></tr>)}</tbody></table></div>
        <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500">Page {meta.current_page} of {Math.max(meta.last_page, 1)} · {meta.total} total</p><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 disabled:opacity-40"><ChevronLeft size={14}/> Previous</button><button type="button" disabled={page >= meta.last_page} onClick={() => setPage((value) => value + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 disabled:opacity-40">Next <ChevronRight size={14}/></button></div></div>
      </section>
      {selectedId !== null && (detailLoading ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><div className="rounded-xl bg-white p-6 text-sm text-slate-600"><LoaderCircle className="mr-2 inline animate-spin" size={17}/>Loading invoice...</div></div> : selectedInvoice ? <InvoiceModal invoice={selectedInvoice} onClose={() => { setSelectedId(null); setSelectedInvoice(null); setDetailError(""); }}/> : <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><div role="alert" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"><div className="flex justify-between"><h2 className="font-semibold text-slate-900">Unable to load invoice</h2><button type="button" onClick={() => setSelectedId(null)} aria-label="Close" className="text-slate-400"><X size={18}/></button></div><p className="mt-2 text-sm text-rose-700">{detailError || "Invoice details are unavailable."}</p><button type="button" onClick={() => setSelectedId(null)} className="mt-4 rounded-lg border border-slate-200 px-3 py-2 text-sm">Close</button></div></div>)}
    </div>
  );
}
