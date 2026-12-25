"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Edit3,
  LoaderCircle,
  RefreshCw,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Users,
  Wrench,
  ClipboardList,
  CarFront,
  X,
} from "lucide-react";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { apiJsonRequest, apiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type {
  ApiListResponse,
  ManagedUserRecord,
  OwnerOption,
  PaginationMeta,
  ResourceKind,
  ResourceRecord,
  ServiceRecord,
  VehicleRecord,
} from "@/features/admin/master-data/types";

type Props = { resource: ResourceKind };
type Column = { key: string; label: string; render: (item: ResourceRecord) => React.ReactNode };

const resourceConfig: Record<ResourceKind, { title: string; description: string; singular: string; endpoint: string }> = {
  "car-owners": { title: "Car Owners", description: "Manage customer accounts and their registered vehicles.", singular: "Car Owner", endpoint: "/admin/car-owners" },
  mechanics: { title: "Mechanics", description: "Manage workshop technicians and their assignment workload.", singular: "Mechanic", endpoint: "/admin/mechanics" },
  services: { title: "Services", description: "Maintain workshop services and their current prices.", singular: "Service", endpoint: "/admin/services" },
  vehicles: { title: "Vehicles", description: "Register customer vehicles and maintain vehicle information.", singular: "Vehicle", endpoint: "/admin/vehicles" },
};

function money(value: string | number): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat("en-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}

function dateLabel(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const validation = error.errors ? Object.values(error.errors).flat().join(" ") : "";
    return validation ? `${error.message} ${validation}` : error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function isManagedUser(item: ResourceRecord): item is ManagedUserRecord {
  return "role" in item;
}
function isService(item: ResourceRecord): item is ServiceRecord {
  return "price" in item && "is_active" in item;
}
function isVehicle(item: ResourceRecord): item is VehicleRecord {
  return "license_plate" in item;
}

function StatusPill({ active }: { active: boolean }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{active ? "Active" : "Inactive"}</span>;
}

function EmptyForm(): Record<string, string> {
  return { name: "", email: "", password: "", description: "", price: "", owner_id: "", license_plate: "", brand: "", model: "", production_year: "", color: "" };
}

export function MasterDataManager({ resource }: Props) {
  const config = resourceConfig[resource];
  const [rows, setRows] = useState<ResourceRecord[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ current_page: 1, per_page: 10, total: 0, last_page: 1 });
  const [owners, setOwners] = useState<OwnerOption[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [pageError, setPageError] = useState("");
  const [formError, setFormError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceRecord | null>(null);
  const [form, setForm] = useState<Record<string, string>>(EmptyForm);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;

    const params = new URLSearchParams({
      page: String(page),
      per_page: "10",
    });

    if (debouncedSearch.trim()) {
      params.set("search", debouncedSearch.trim());
    }

    if (resource !== "vehicles" && activeFilter !== "all") {
      params.set("is_active", activeFilter);
    }

    apiRequest<ApiListResponse<ResourceRecord>>(
      `${config.endpoint}?${params.toString()}`
    )
      .then((response) => {
        if (cancelled) return;

        setRows(Array.isArray(response.data) ? response.data : []);

        setMeta(
          response.meta ?? {
            current_page: page,
            per_page: 10,
            total: response.data?.length ?? 0,
            last_page: 1,
          }
        );

        setPageError("");
      })
      .catch((error) => {
        if (cancelled) return;

        setPageError(errorText(error));
        setRows([]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeFilter,
    config.endpoint,
    debouncedSearch,
    page,
    refreshKey,
    resource,
  ]);

  useEffect(() => {
    if (resource !== "vehicles") return;
    let cancelled = false;
    apiRequest<ApiListResponse<OwnerOption>>("/admin/car-owners?per_page=100&is_active=true")
      .then((response) => { if (!cancelled) setOwners(response.data ?? []); })
      .catch(() => { if (!cancelled) setOwners([]); });
    return () => { cancelled = true; };
  }, [resource]);

  const columns = useMemo<Column[]>(() => {
    if (resource === "car-owners") return [
      { key: "owner", label: "Car Owner", render: (item) => <div><p className="font-semibold text-slate-800">{isManagedUser(item) ? item.name : "—"}</p><p className="mt-0.5 text-xs text-slate-500">{isManagedUser(item) ? item.email : ""}</p></div> },
      { key: "vehicles", label: "Vehicles", render: (item) => <span className="text-sm text-slate-600">{isManagedUser(item) ? item.vehicles_count ?? 0 : 0}</span> },
      { key: "created", label: "Created", render: (item) => <span className="text-sm text-slate-500">{dateLabel(item.created_at)}</span> },
      { key: "status", label: "Status", render: (item) => <StatusPill active={isManagedUser(item) && item.is_active} /> },
    ];
    if (resource === "mechanics") return [
      { key: "mechanic", label: "Mechanic", render: (item) => <div><p className="font-semibold text-slate-800">{isManagedUser(item) ? item.name : "—"}</p><p className="mt-0.5 text-xs text-slate-500">{isManagedUser(item) ? item.email : ""}</p></div> },
      { key: "active", label: "Active Assignments", render: (item) => <span className="text-sm text-slate-600">{isManagedUser(item) ? item.active_assignments_count ?? 0 : 0}</span> },
      { key: "total", label: "Total Assignments", render: (item) => <span className="text-sm text-slate-600">{isManagedUser(item) ? item.total_assignments_count ?? 0 : 0}</span> },
      { key: "status", label: "Status", render: (item) => <StatusPill active={isManagedUser(item) && item.is_active} /> },
    ];
    if (resource === "services") return [
      { key: "service", label: "Service", render: (item) => <div><p className="font-semibold text-slate-800">{isService(item) ? item.name : "—"}</p><p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">{isService(item) ? item.description || "No description" : ""}</p></div> },
      { key: "price", label: "Price", render: (item) => <span className="text-sm font-medium text-slate-700">{isService(item) ? money(item.price) : "—"}</span> },
      { key: "status", label: "Status", render: (item) => <StatusPill active={isService(item) && item.is_active} /> },
      { key: "created", label: "Created", render: (item) => <span className="text-sm text-slate-500">{dateLabel(item.created_at)}</span> },
    ];
    return [
      { key: "vehicle", label: "Vehicle", render: (item) => <div className="flex items-center gap-3">{isVehicle(item) && <VehicleIllustration vehicle={item} size="sm" />}<div><p className="font-semibold text-slate-800">{isVehicle(item) ? `${item.brand} ${item.model}` : "—"}</p><p className="mt-0.5 text-xs text-slate-500">{isVehicle(item) ? item.license_plate : ""}</p></div></div> },
      { key: "owner", label: "Owner", render: (item) => <div><p className="text-sm text-slate-700">{isVehicle(item) ? item.owner?.name ?? `Owner #${item.owner_id}` : "—"}</p><p className="text-xs text-slate-500">{isVehicle(item) ? item.owner?.email ?? "" : ""}</p></div> },
      { key: "year", label: "Year / Color", render: (item) => <span className="text-sm text-slate-600">{isVehicle(item) ? [item.production_year, item.color].filter(Boolean).join(" · ") || "—" : "—"}</span> },
      { key: "orders", label: "Repair Orders", render: (item) => <span className="text-sm text-slate-600">{isVehicle(item) ? item.repair_orders_count ?? 0 : 0}</span> },
    ];
  }, [resource]);

  function openCreate() {
    setEditing(null);
    setForm(EmptyForm());
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: ResourceRecord) {
    const next = EmptyForm();
    if (isManagedUser(item)) Object.assign(next, { name: item.name, email: item.email });
    if (isService(item)) Object.assign(next, { name: item.name, description: item.description ?? "", price: item.price });
    if (isVehicle(item)) Object.assign(next, { owner_id: String(item.owner_id), license_plate: item.license_plate, brand: item.brand, model: item.model, production_year: item.production_year ? String(item.production_year) : "", color: item.color ?? "" });
    setEditing(item);
    setForm(next);
    setFormError("");
    setModalOpen(true);
  }

  function updateField(key: string, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      let payload: Record<string, unknown>;
      if (resource === "car-owners" || resource === "mechanics") {
        payload = { name: form.name.trim(), email: form.email.trim() };
        if (!editing || form.password.trim()) payload.password = form.password;
      } else if (resource === "services") {
        payload = { name: form.name.trim(), description: form.description.trim() || null, price: form.price };
      } else {
        payload = {
          owner_id: Number(form.owner_id),
          license_plate: form.license_plate.trim(),
          brand: form.brand.trim(),
          model: form.model.trim(),
          production_year: form.production_year ? Number(form.production_year) : null,
          color: form.color.trim() || null,
        };
      }

      if (editing) await apiJsonRequest(`${config.endpoint}/${editing.id}`, "PATCH", payload);
      else await apiJsonRequest(config.endpoint, "POST", payload);

      setModalOpen(false);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      setFormError(errorText(error));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item: ResourceRecord) {
    if (!isManagedUser(item) && !isService(item)) return;
    const active = item.is_active;
    const endpoint = `${config.endpoint}/${item.id}/${active ? "deactivate" : "activate"}`;
    setActionId(item.id);
    setPageError("");
    try {
      await apiJsonRequest(endpoint, "PATCH");
      setRefreshKey((key) => key + 1);
    } catch (error) {
      setPageError(errorText(error));
    } finally {
      setActionId(null);
    }
  }

  async function deleteService(item: ResourceRecord) {
    if (!isService(item)) return;
    if (!window.confirm(`Permanently delete service "${item.name}"? Services used by repair history cannot be deleted.`)) return;
    setActionId(item.id);
    setPageError("");
    try {
      await apiJsonRequest(`${config.endpoint}/${item.id}`, "DELETE");
      setRefreshKey((key) => key + 1);
    } catch (error) {
      setPageError(errorText(error));
    } finally {
      setActionId(null);
    }
  }

  const titleIcon = resource === "car-owners" ? Users : resource === "mechanics" ? Wrench : resource === "services" ? ClipboardList : CarFront;
  const TitleIcon = titleIcon;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-blue-600"><TitleIcon size={16} /> Master Data</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">{config.title}</h1>
          <p className="mt-1 text-sm text-slate-500">{config.description}</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><CirclePlus size={17} /> Add {config.singular}</button>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={`Search ${config.title.toLowerCase()}...`} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50" /></div>
        {resource !== "vehicles" && <select value={activeFilter} onChange={(event) => { setActiveFilter(event.target.value); setPage(1); }} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400"><option value="all">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select>}
        <button onClick={() => setRefreshKey((key) => key + 1)} disabled={loading} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh</button>
      </div>

      {pageError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0" />{pageError}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-slate-800">All {config.title}</h2><p className="mt-1 text-xs text-slate-500">{meta.total} records found</p></div><span className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs text-slate-500">Page {meta.current_page} of {Math.max(meta.last_page, 1)}</span></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-slate-50/80"><tr>{columns.map((column) => <th key={column.key} className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{column.label}</th>)}<th className="px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={columns.length + 1} className="px-5 py-14 text-center text-sm text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={17} />Loading {config.title.toLowerCase()}...</td></tr> : rows.length === 0 ? <tr><td colSpan={columns.length + 1} className="px-5 py-14 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Search size={19} /></div><p className="mt-3 text-sm font-medium text-slate-700">No records found</p><p className="mt-1 text-xs text-slate-500">Try another search or add a new {config.singular.toLowerCase()}.</p></td></tr> : rows.map((item) => <tr key={item.id} className="transition hover:bg-slate-50/70">{columns.map((column) => <td key={column.key} className="px-5 py-4 align-middle">{column.render(item)}</td>)}<td className="px-5 py-4"><div className="flex items-center justify-end gap-1.5"><button title="Edit" aria-label={`Edit ${config.singular}`} onClick={() => openEdit(item)} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 size={16} /></button>{(isManagedUser(item) || isService(item)) && <button title={item.is_active ? "Deactivate" : "Activate"} aria-label={`${item.is_active ? "Deactivate" : "Activate"} ${config.singular}`} disabled={actionId === item.id} onClick={() => void toggleActive(item)} className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-50">{actionId === item.id ? <LoaderCircle className="animate-spin" size={16} /> : item.is_active ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}</button>}{resource === "services" && <button title="Delete" aria-label="Delete service" disabled={actionId === item.id} onClick={() => void deleteService(item)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"><Trash2 size={16} /></button>}</div></td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-slate-500">Showing {rows.length ? (meta.current_page - 1) * meta.per_page + 1 : 0}–{(meta.current_page - 1) * meta.per_page + rows.length} of {meta.total}</p><div className="flex items-center gap-2"><button disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={14} />Previous</button><button disabled={page >= meta.last_page || loading} onClick={() => setPage((current) => current + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight size={14} /></button></div></div>
      </div>

      {modalOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
        <div role="dialog" aria-modal="true" aria-labelledby="resource-form-title" className="my-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5"><div><h2 id="resource-form-title" className="text-lg font-semibold text-slate-900">{editing ? `Edit ${config.singular}` : `Add ${config.singular}`}</h2><p className="mt-1 text-xs text-slate-500">Enter the information below. Required fields are marked by the form.</p></div><button onClick={() => setModalOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close dialog"><X size={18} /></button></div>
          <form onSubmit={submitForm} className="space-y-4 px-6 py-5">
            {(resource === "car-owners" || resource === "mechanics") && <>
              <Field label="Full name"><input required minLength={2} maxLength={255} value={form.name} onChange={(e) => updateField("name", e.target.value)} className={inputClass} placeholder="e.g. Alex Johnson" /></Field>
              <Field label="Email address"><input required type="email" autoComplete="off" maxLength={255} value={form.email} onChange={(e) => updateField("email", e.target.value)} className={inputClass} placeholder="name@example.com" /></Field>
              <Field label={editing ? "New password (leave blank to keep current)" : "Temporary password"}><input required={!editing} minLength={8} maxLength={255} type="password" autoComplete="new-password" value={form.password} onChange={(e) => updateField("password", e.target.value)} className={inputClass} placeholder={editing ? "Leave blank to keep current password" : "At least 8 characters"} /></Field>
            </>}
            {resource === "services" && <>
              <Field label="Service name"><input required minLength={2} maxLength={150} value={form.name} onChange={(e) => updateField("name", e.target.value)} className={inputClass} placeholder="e.g. Engine Tune Up" /></Field>
              <Field label="Description"><textarea rows={3} value={form.description} onChange={(e) => updateField("description", e.target.value)} className={inputClass} placeholder="Describe the workshop service..." /></Field>
              <Field label="Price (IDR)"><input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => updateField("price", e.target.value)} className={inputClass} placeholder="350000.00" /></Field>
            </>}
            {resource === "vehicles" && <>
              <Field label="Car owner"><select required value={form.owner_id} onChange={(e) => updateField("owner_id", e.target.value)} disabled={Boolean(editing && isVehicle(editing) && (editing.repair_orders_count ?? 0) > 0)} className={inputClass}><option value="">Select an active Car Owner</option>{owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name} — {owner.email}</option>)}</select>{editing && isVehicle(editing) && (editing.repair_orders_count ?? 0) > 0 && <p className="mt-1 text-xs text-amber-700">Owner cannot be changed because this vehicle has Repair Order history.</p>}</Field>
              <div className="grid gap-4 sm:grid-cols-2"><Field label="License plate"><input required maxLength={20} value={form.license_plate} onChange={(e) => updateField("license_plate", e.target.value.toUpperCase())} className={inputClass} placeholder="DK 1234 AB" /></Field><Field label="Production year"><input type="number" min="1886" max={new Date().getFullYear() + 1} value={form.production_year} onChange={(e) => updateField("production_year", e.target.value)} className={inputClass} placeholder="2022" /></Field></div>
              <div className="grid gap-4 sm:grid-cols-2"><Field label="Brand"><input required maxLength={100} value={form.brand} onChange={(e) => updateField("brand", e.target.value)} className={inputClass} placeholder="Honda" /></Field><Field label="Model"><input required maxLength={100} value={form.model} onChange={(e) => updateField("model", e.target.value)} className={inputClass} placeholder="Civic" /></Field></div>
              <Field label="Color"><input maxLength={50} value={form.color} onChange={(e) => updateField("color", e.target.value)} className={inputClass} placeholder="White" /></Field>
            </>}
            {formError && <div role="alert" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="shrink-0" />{formError}</div>}
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end"><button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button><button disabled={saving} type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? <LoaderCircle className="animate-spin" size={16} /> : <Check size={16} />}{saving ? "Saving..." : editing ? "Save changes" : `Create ${config.singular}`}</button></div>
          </form>
        </div>
      </div>}
    </div>
  );
}

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-50 disabled:cursor-not-allowed disabled:bg-slate-100";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-sm font-medium text-slate-700">{label}{children}</label>;
}
