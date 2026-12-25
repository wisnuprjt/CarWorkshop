"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FilePlus2,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { apiJsonRequest, apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type {
  ApiListResponse,
  ApiResourceResponse,
  PaginationMeta,
  RepairItemRecord,
  RepairOrderRecord,
  ServiceOption,
  VehicleOption,
} from "@/features/admin/repair-orders/types";

const INITIAL_META: PaginationMeta = { current_page: 1, per_page: 10, total: 0, last_page: 1 };
const STATUS_OPTIONS = [
  ["pending_diagnosis", "Pending Diagnosis"],
  ["awaiting_approval", "Awaiting Approval"],
  ["approved", "Approved"],
  ["in_progress", "In Progress"],
  ["ready_for_inspection", "Ready for Inspection"],
  ["rework_required", "Rework Required"],
  ["completed", "Completed"],
  ["rejected", "Rejected"],
  ["cancelled", "Cancelled"],
] as const;

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const validation = error.errors ? Object.values(error.errors).flat().join(" ") : "";
    return validation ? `${error.message} ${validation}` : error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function money(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("en-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}

function dateLabel(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

function humanize(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusClass(status: string): string {
  const styles: Record<string, string> = {
    pending_diagnosis: "bg-slate-100 text-slate-700",
    awaiting_approval: "bg-amber-50 text-amber-700",
    approved: "bg-blue-50 text-blue-700",
    in_progress: "bg-indigo-50 text-indigo-700",
    ready_for_inspection: "bg-emerald-50 text-emerald-700",
    rework_required: "bg-orange-50 text-orange-700",
    completed: "bg-green-50 text-green-700",
    rejected: "bg-rose-50 text-rose-700",
    cancelled: "bg-slate-100 text-slate-500",
  };
  return styles[status] ?? "bg-slate-100 text-slate-600";
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}>{humanize(status)}</span>;
}

function dateTimeLocal(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function Modal({ title, description, onClose, children, wide = false }: { title: string; description?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${wide ? "max-w-4xl" : "max-w-xl"}`}>
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-5 py-4 sm:px-6">
          <div><h2 className="text-lg font-semibold text-slate-950">{title}</h2>{description && <p className="mt-1 text-sm text-slate-500">{description}</p>}</div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </section>
    </div>
  );
}

export function RepairOrderManager() {
  const [rows, setRows] = useState<RepairOrderRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(INITIAL_META);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [optionsError, setOptionsError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createForm, setCreateForm] = useState({ vehicle_id: "", received_at: dateTimeLocal(new Date().toISOString()), diagnosis: "" });

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<RepairOrderRecord | null>(null);
  const [items, setItems] = useState<RepairItemRecord[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [savingDiagnosis, setSavingDiagnosis] = useState(false);
  const [itemFormOpen, setItemFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RepairItemRecord | null>(null);
  const [itemForm, setItemForm] = useState({ service_id: "", quantity: "1", notes: "" });
  const [savingItem, setSavingItem] = useState(false);
  const [itemError, setItemError] = useState("");
  const [itemActionId, setItemActionId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), per_page: "10" });
    if (statusFilter !== "all") params.set("status", statusFilter);
    apiRequest<ApiListResponse<RepairOrderRecord>>(`/admin/repair-orders?${params.toString()}`)
      .then((response) => {
        if (cancelled) return;
        setRows(Array.isArray(response.data) ? response.data : []);
        setMeta(response.meta ?? { ...INITIAL_META, current_page: page, total: response.data?.length ?? 0 });
        setPageError("");
      })
      .catch((error: unknown) => { if (!cancelled) { setPageError(errorText(error)); setRows([]); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, statusFilter, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<ApiListResponse<VehicleOption>>("/admin/vehicles?per_page=100"),
      apiRequest<ApiListResponse<ServiceOption>>("/admin/services?per_page=100&is_active=true"),
    ])
      .then(([vehicleResponse, serviceResponse]) => {
        if (cancelled) return;
        setVehicles(vehicleResponse.data ?? []);
        setServices((serviceResponse.data ?? []).filter((service) => service.is_active));
        setOptionsError("");
      })
      .catch((error: unknown) => { if (!cancelled) setOptionsError(errorText(error)); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (selectedId === null) return;
    let cancelled = false;
    Promise.all([
      apiRequest<ApiResourceResponse<RepairOrderRecord>>(`/admin/repair-orders/${selectedId}`),
      apiRequest<ApiResourceResponse<RepairItemRecord[]> | ApiListResponse<RepairItemRecord>>(`/admin/repair-orders/${selectedId}/items`),
    ])
      .then(([detailResponse, itemResponse]) => {
        if (cancelled) return;
        const itemData = Array.isArray(itemResponse.data) ? itemResponse.data : [];
        setDetail({ ...detailResponse.data, repair_items: itemData });
        setItems(itemData);
        setDiagnosis(detailResponse.data.diagnosis ?? "");
        setDetailError("");
      })
      .catch((error: unknown) => { if (!cancelled) setDetailError(errorText(error)); })
      .finally(() => { if (!cancelled) setDetailLoading(false); });
    return () => { cancelled = true; };
  }, [selectedId, refreshKey]);

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => [row.code, row.vehicle?.license_plate, row.vehicle?.brand, row.vehicle?.model, row.vehicle?.owner?.name]
      .some((value) => value?.toLowerCase().includes(term)));
  }, [rows, search]);

  const canEditDraft = detail?.status === "pending_diagnosis";
  const canCancel = detail && ["pending_diagnosis", "awaiting_approval", "approved"].includes(detail.status);
  const proposalTotal = detail?.proposal_total ?? items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);

  function refresh() {
    if (selectedId !== null) setDetailLoading(true);
    setRefreshKey((value) => value + 1);
  }

  function openDetails(id: number) {
    setDetail(null);
    setItems([]);
    setDetailError("");
    setDetailLoading(true);
    setSelectedId(id);
  }

  function openCreate() {
    setCreateForm({ vehicle_id: "", received_at: dateTimeLocal(new Date().toISOString()), diagnosis: "" });
    setCreateError("");
    setCreateOpen(true);
  }

  async function createRepairOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setCreateError("");
    try {
      const payload = {
        vehicle_id: Number(createForm.vehicle_id),
        received_at: new Date(createForm.received_at).toISOString(),
        diagnosis: createForm.diagnosis.trim() || null,
      };
      const response = await apiJsonRequest<ApiResourceResponse<RepairOrderRecord>>("/admin/repair-orders", "POST", payload);
      setCreateOpen(false);
      refresh();
      setDetailLoading(true);
      setSelectedId(response.data.id);
    } catch (error) {
      setCreateError(errorText(error));
    } finally {
      setCreating(false);
    }
  }

  async function saveDiagnosis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setSavingDiagnosis(true);
    setDetailError("");
    try {
      await apiJsonRequest(`/admin/repair-orders/${detail.id}`, "PATCH", { diagnosis: diagnosis.trim() || null });
      refresh();
    } catch (error) {
      setDetailError(errorText(error));
    } finally {
      setSavingDiagnosis(false);
    }
  }

  function openAddItem() {
    setEditingItem(null);
    setItemForm({ service_id: "", quantity: "1", notes: "" });
    setItemError("");
    setItemFormOpen(true);
  }

  function openEditItem(item: RepairItemRecord) {
    setEditingItem(item);
    setItemForm({ service_id: String(item.service_id), quantity: String(item.quantity), notes: item.notes ?? "" });
    setItemError("");
    setItemFormOpen(true);
  }

  async function saveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setSavingItem(true);
    setItemError("");
    const payload = { service_id: Number(itemForm.service_id), quantity: Number(itemForm.quantity), notes: itemForm.notes.trim() || null };
    try {
      if (editingItem) {
        await apiJsonRequest(`/admin/repair-orders/${detail.id}/items/${editingItem.id}`, "PATCH", payload);
      } else {
        await apiJsonRequest(`/admin/repair-orders/${detail.id}/items`, "POST", payload);
      }
      setItemFormOpen(false);
      refresh();
    } catch (error) {
      setItemError(errorText(error));
    } finally {
      setSavingItem(false);
    }
  }

  async function deleteItem(item: RepairItemRecord) {
    if (!detail || !window.confirm(`Remove ${item.service_name} from this proposal?`)) return;
    setItemActionId(item.id);
    setDetailError("");
    try {
      await apiRequest(`/admin/repair-orders/${detail.id}/items/${item.id}`, { method: "DELETE" });
      refresh();
    } catch (error) {
      setDetailError(errorText(error));
    } finally {
      setItemActionId(null);
    }
  }

  async function submitProposal() {
    if (!detail) return;
    if (!window.confirm(`Submit the service proposal for ${detail.code}? The proposal will be locked after submission.`)) return;
    setSubmitting(true);
    setDetailError("");
    try {
      await apiJsonRequest(`/admin/repair-orders/${detail.id}/submit-proposal`, "POST");
      refresh();
    } catch (error) {
      setDetailError(errorText(error));
    } finally {
      setSubmitting(false);
    }
  }

  async function cancelRepairOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setCancelling(true);
    setDetailError("");
    try {
      await apiJsonRequest(`/admin/repair-orders/${detail.id}/cancel`, "POST", { reason: cancelReason.trim() });
      setCancelReason("");
      refresh();
    } catch (error) {
      setDetailError(errorText(error));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm font-medium text-blue-600">Workshop Operations</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Repair Orders</h1><p className="mt-1 text-sm text-slate-500">Receive vehicles, record diagnoses, prepare service proposals, and monitor repair progress.</p></div>
        <button type="button" onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Plus size={17} /> Create Repair Order</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="relative block"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search current page: code, vehicle, plate, or owner..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" /></label>
        <label className="relative"><select value={statusFilter} onChange={(event) => { setPage(1); setStatusFilter(event.target.value); }} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-9 text-sm text-slate-700 outline-none focus:border-blue-400"><option value="all">All statuses</option>{STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" /></label>
      </div>

      {pageError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{pageError}<button type="button" onClick={refresh} className="ml-auto shrink-0 font-semibold underline">Retry</button></div>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-slate-900">All Repair Orders</h2><p className="mt-1 text-xs text-slate-500">{meta.total} records · Select a row to manage its draft and proposal.</p></div><button type="button" onClick={refresh} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Refresh repair orders"><RefreshCw size={16} /></button></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead className="bg-slate-50"><tr>{["Repair Order", "Vehicle", "Car Owner", "Received", "Status", ""].map((heading) => <th key={heading} className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{heading}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">
          {loading ? <tr><td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={17} />Loading repair orders...</td></tr> : filteredRows.length === 0 ? <tr><td colSpan={6} className="px-5 py-14 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500"><ClipboardList size={19} /></div><p className="mt-3 text-sm font-medium text-slate-700">No Repair Orders found</p><p className="mt-1 text-xs text-slate-500">Create a new Repair Order or adjust your search and filters.</p></td></tr> : filteredRows.map((row) => <tr key={row.id} className="transition hover:bg-slate-50/70"><td className="px-5 py-4"><p className="text-sm font-semibold text-slate-800">{row.code}</p><p className="mt-0.5 text-xs text-slate-400">ID #{row.id}</p></td><td className="px-5 py-4"><p className="text-sm font-medium text-slate-700">{row.vehicle ? `${row.vehicle.brand} ${row.vehicle.model}` : "Vehicle details unavailable"}</p><p className="mt-0.5 text-xs text-slate-500">{row.vehicle?.license_plate ?? "—"}</p></td><td className="px-5 py-4 text-sm text-slate-600">{row.vehicle?.owner?.name ?? "—"}</td><td className="px-5 py-4 text-sm text-slate-500">{dateLabel(row.received_at)}</td><td className="px-5 py-4"><StatusBadge status={row.status} /></td><td className="px-5 py-4 text-right"><button type="button" onClick={() => openDetails(row.id)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">Manage <ArrowRight size={14} /></button></td></tr>)}
        </tbody></table></div>
        <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500">Page {meta.current_page} of {Math.max(meta.last_page, 1)} · {meta.total} total</p><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 disabled:opacity-40"><ChevronLeft size={14} /> Previous</button><button type="button" disabled={page >= meta.last_page} onClick={() => setPage((value) => value + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 disabled:opacity-40">Next <ChevronRight size={14} /></button></div></div>
      </section>

      {createOpen && <Modal title="Create Repair Order" description="Register a vehicle received by the workshop." onClose={() => setCreateOpen(false)}>
        <form onSubmit={(event) => void createRepairOrder(event)} className="space-y-4">
          {createError && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{createError}</div>}
          {optionsError && <div role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-700">Some selection data could not be loaded: {optionsError}</div>}
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Vehicle <span className="text-rose-500">*</span></span><select required value={createForm.vehicle_id} onChange={(event) => setCreateForm((form) => ({ ...form, vehicle_id: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400"><option value="">Select a registered vehicle</option>{vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.brand} {vehicle.model} · {vehicle.license_plate}{vehicle.owner?.name ? ` · ${vehicle.owner.name}` : ""}</option>)}</select>{vehicles.length === 0 && <span className="mt-1 block text-xs text-slate-500">No registered vehicles are available. Register a vehicle in Master Data first.</span>}</label>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Received at <span className="text-rose-500">*</span></span><input required type="datetime-local" value={createForm.received_at} onChange={(event) => setCreateForm((form) => ({ ...form, received_at: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" /></label>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Initial diagnosis <span className="text-xs font-normal text-slate-400">(optional)</span></span><textarea rows={3} maxLength={10000} value={createForm.diagnosis} onChange={(event) => setCreateForm((form) => ({ ...form, diagnosis: event.target.value }))} placeholder="Describe the initial findings, if already available..." className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400" /></label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600">Cancel</button><button type="submit" disabled={creating || !createForm.vehicle_id || !createForm.received_at} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{creating ? <LoaderCircle className="animate-spin" size={16} /> : <Plus size={16} />} Create Repair Order</button></div>
        </form>
      </Modal>}

      {selectedId !== null && <Modal title={detail?.code ?? "Repair Order Details"} description="Manage the diagnosis, repair items, and service proposal." onClose={() => { setSelectedId(null); setDetail(null); setItems([]); }} wide>
        {detailLoading ? <div className="py-16 text-center text-sm text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={18} />Loading Repair Order details...</div> : detailError && !detail ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{detailError}</div> : detail ? <div className="space-y-5">
          {detailError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{detailError}</div>}
          <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Status</p><div className="mt-2"><StatusBadge status={detail.status} /></div></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Vehicle</p><p className="mt-1 text-sm font-semibold text-slate-800">{detail.vehicle ? `${detail.vehicle.brand} ${detail.vehicle.model}` : "—"}</p><p className="text-xs text-slate-500">{detail.vehicle?.license_plate ?? "—"}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Car Owner</p><p className="mt-1 text-sm font-semibold text-slate-800">{detail.vehicle?.owner?.name ?? "—"}</p><p className="text-xs text-slate-500">Received {dateLabel(detail.received_at)}</p></div></div>

          <section className="rounded-xl border border-slate-200 p-4"><div className="mb-3 flex items-center gap-2"><Wrench size={17} className="text-blue-600"/><h3 className="text-sm font-semibold text-slate-900">Diagnosis</h3></div><form onSubmit={(event) => void saveDiagnosis(event)} className="space-y-3"><textarea rows={3} maxLength={10000} disabled={!canEditDraft} value={diagnosis} onChange={(event) => setDiagnosis(event.target.value)} placeholder="Record the vehicle diagnosis..." className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400 disabled:bg-slate-50 disabled:text-slate-500"/><div className="flex justify-end"><button type="submit" disabled={!canEditDraft || savingDiagnosis} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">{savingDiagnosis ? <LoaderCircle className="animate-spin" size={14}/> : <Check size={14}/>} Save Diagnosis</button></div></form></section>

          <section className="overflow-hidden rounded-xl border border-slate-200"><div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-sm font-semibold text-slate-900">Repair Items</h3><p className="text-xs text-slate-500">Service prices and subtotals are calculated by the backend.</p></div>{canEditDraft && <button type="button" onClick={openAddItem} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"><Plus size={14}/> Add Service</button>}</div>
            <div className="divide-y divide-slate-100">{items.length === 0 ? <div className="px-4 py-9 text-center"><FilePlus2 className="mx-auto text-slate-300" size={25}/><p className="mt-2 text-sm font-medium text-slate-700">No repair items yet</p><p className="mt-1 text-xs text-slate-500">Add at least one active service before submitting the proposal.</p></div> : items.map((item) => <div key={item.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-slate-800">{item.service_name}</p><p className="mt-0.5 text-xs text-slate-500">{item.notes || item.description || "No additional notes"}</p><p className="mt-1 text-xs text-slate-500">{money(item.unit_price)} × {item.quantity}</p></div><div className="flex items-center justify-between gap-3 sm:justify-end"><p className="text-sm font-semibold text-slate-900">{money(item.subtotal)}</p>{canEditDraft && <div className="flex gap-1"><button type="button" onClick={() => openEditItem(item)} className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50">Edit</button><button type="button" disabled={itemActionId === item.id} onClick={() => void deleteItem(item)} aria-label={`Remove ${item.service_name}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50">{itemActionId === item.id ? <LoaderCircle size={15} className="animate-spin"/> : <Trash2 size={15}/>}</button></div>}</div></div>)}</div>
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3"><span className="text-sm font-semibold text-slate-700">Proposal Total</span><span className="text-lg font-bold text-slate-950">{money(proposalTotal)}</span></div>
          </section>

          {detail.status === "pending_diagnosis" && <div className="flex flex-col gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => { if (diagnosis.trim() && items.length > 0) void submitProposal(); else setDetailError("A diagnosis and at least one Repair Item are required before submitting the proposal."); }} disabled={submitting || !diagnosis.trim() || items.length === 0} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{submitting ? <LoaderCircle className="animate-spin" size={16}/> : <Send size={16}/>} Submit Service Proposal</button></div>}
          {canCancel && <form onSubmit={(event) => void cancelRepairOrder(event)} className="rounded-xl border border-rose-100 bg-rose-50/60 p-4"><label className="block"><span className="text-sm font-semibold text-rose-800">Cancel Repair Order</span><span className="mt-1 block text-xs text-rose-700">Only allowed before any mechanic starts working. A reason is required.</span><textarea required minLength={3} maxLength={5000} rows={2} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Reason for cancellation..." className="mt-3 w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm outline-none focus:border-rose-400"/></label><div className="mt-2 flex justify-end"><button type="submit" disabled={cancelling || !cancelReason.trim()} className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">{cancelling ? "Cancelling..." : "Cancel Repair Order"}</button></div></form>}

          {detail.status_histories && detail.status_histories.length > 0 && <section className="rounded-xl border border-slate-200 p-4"><h3 className="mb-3 text-sm font-semibold text-slate-900">Status History</h3><div className="space-y-3">{detail.status_histories.map((history) => <div key={history.id} className="flex gap-3"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-500"/><div className="min-w-0"><p className="text-xs font-medium text-slate-800">{history.from_status ? `${humanize(history.from_status)} → ` : "Created → "}{humanize(history.to_status)}</p><p className="mt-0.5 text-xs text-slate-500">{dateLabel(history.changed_at)}{history.changed_by?.name ? ` · ${history.changed_by.name}` : ""}</p>{history.notes && <p className="mt-1 text-xs text-slate-500">{history.notes}</p>}</div></div>)}</div></section>}
        </div> : null}
      </Modal>}

      {itemFormOpen && selectedId !== null && <Modal title={editingItem ? "Edit Repair Item" : "Add Repair Item"} description="Select an active service. The unit price is taken from the service catalog." onClose={() => setItemFormOpen(false)}>
        <form onSubmit={(event) => void saveItem(event)} className="space-y-4">
          {itemError && <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{itemError}</div>}
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Active Service *</span><select required value={itemForm.service_id} onChange={(event) => setItemForm((form) => ({ ...form, service_id: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400"><option value="">Select a service</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name} · {money(service.price)}</option>)}</select>{services.length === 0 && <span className="mt-1 block text-xs text-amber-700">No active services found. Add or activate a service in Master Data.</span>}</label>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Quantity *</span><input required min={1} max={100000} type="number" value={itemForm.quantity} onChange={(event) => setItemForm((form) => ({ ...form, quantity: event.target.value }))} className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400"/></label>
          <label className="block"><span className="mb-1.5 block text-sm font-medium text-slate-700">Notes</span><textarea rows={3} maxLength={5000} value={itemForm.notes} onChange={(event) => setItemForm((form) => ({ ...form, notes: event.target.value }))} placeholder="Additional notes for this service..." className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400"/></label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" onClick={() => setItemFormOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600">Cancel</button><button type="submit" disabled={savingItem || !itemForm.service_id || Number(itemForm.quantity) < 1} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{savingItem ? <LoaderCircle className="animate-spin" size={16}/> : <Check size={16}/>} {editingItem ? "Save Changes" : "Add Repair Item"}</button></div>
        </form>
      </Modal>}
    </div>
  );
}
