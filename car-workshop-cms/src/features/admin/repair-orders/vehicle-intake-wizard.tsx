"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CarFront, Check, ClipboardList, LoaderCircle, Plus, Search, UserRound } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { apiJsonRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateTimeLabel, errorText } from "@/lib/utils/format";
import type { ApiListResponse, ApiResourceResponse } from "@/types/api";
import type { RepairOrderRecord } from "./types";

/**
 * Vehicle Intake: select or register a Car Owner, select or register one of their Vehicles,
 * then create the Repair Order. Each resource uses its own existing endpoint, so the steps are not atomic:
 * anything already created is kept in wizard state and never re-created on retry.
 */

type OwnerRef = { id: number; name: string; email: string; isNew: boolean };
type VehicleRef = { id: number; license_plate: string; brand: string; model: string; production_year: number | null; color: string | null; isNew: boolean };
type OwnerRecord = { id: number; name: string; email: string; is_active: boolean; vehicles_count?: number };
type VehicleRecord = { id: number; owner_id: number; license_plate: string; brand: string; model: string; production_year: number | null; color: string | null };
type FieldErrors = Record<string, string[]>;
type Step = 1 | 2 | 3 | 4;

const STEPS: { step: Step; label: string }[] = [
  { step: 1, label: "Customer" },
  { step: 2, label: "Vehicle" },
  { step: 3, label: "Workshop Intake" },
  { step: 4, label: "Review & Create" },
];
const OWNER_PAGE_SIZE = 20;
const MAX_YEAR = new Date().getFullYear() + 1;
const inputClass = "w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50";

function nowLocal(): string {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** Split an API failure into a summary and per-field messages (422 validation). */
function toFailure(error: unknown): { message: string; fields: FieldErrors } {
  if (error instanceof ApiError && error.status === 422 && error.errors) {
    return { message: "Please correct the highlighted fields.", fields: error.errors };
  }
  return { message: errorText(error), fields: {} };
}

function Field({ label, error, optional, children }: { label: string; error?: string[]; optional?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}{optional ? <span className="ml-1 text-xs font-normal text-slate-400">(optional)</span> : <span className="text-rose-500"> *</span>}</span>
      {children}
      {error?.map((message) => <span key={message} className="mt-1 block text-xs text-rose-600">{message}</span>)}
    </label>
  );
}

function Alert({ message }: { message: string }) {
  return <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{message}</div>;
}

function ModeToggle<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
      {options.map((option) => (
        <button key={option.value} type="button" onClick={() => onChange(option.value)} aria-pressed={value === option.value} className={`rounded-lg px-3 py-2 text-sm font-medium transition ${value === option.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function SummaryCard({ icon, title, onEdit, children }: { icon: ReactNode; title: string; onEdit?: () => void; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{icon}{title}</p>
        {onEdit && <button type="button" onClick={onEdit} className="text-xs font-semibold text-blue-700 hover:underline">Change</button>}
      </div>
      {children}
    </div>
  );
}

function NewBadge() {
  return <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Newly registered</span>;
}

function vehicleYearColor(vehicle: { production_year: number | null; color: string | null }): string {
  return [vehicle.production_year, vehicle.color].filter(Boolean).join(" · ") || "Year and color not recorded";
}

export function VehicleIntakeWizard({ onClose, onCreated }: { onClose: () => void; onCreated: (repairOrder: RepairOrderRecord) => void }) {
  const [step, setStep] = useState<Step>(1);
  const [owner, setOwner] = useState<OwnerRef | null>(null);
  const [vehicle, setVehicle] = useState<VehicleRef | null>(null);

  // Step 1 — customer
  const [ownerMode, setOwnerMode] = useState<"existing" | "new">("existing");
  const [ownerSearch, setOwnerSearch] = useState("");
  const [ownerQuery, setOwnerQuery] = useState("");
  const [ownerForm, setOwnerForm] = useState({ name: "", email: "", password: "" });
  const [ownerFailure, setOwnerFailure] = useState<{ message: string; fields: FieldErrors } | null>(null);

  // Step 2 — vehicle
  const [vehicleMode, setVehicleMode] = useState<"existing" | "new">("existing");
  const [vehicleForm, setVehicleForm] = useState({ license_plate: "", brand: "", model: "", production_year: "", color: "" });
  const [vehicleFailure, setVehicleFailure] = useState<{ message: string; fields: FieldErrors } | null>(null);

  // Step 3/4 — intake
  const [intake, setIntake] = useState({ received_at: nowLocal(), diagnosis: "" });
  const [intakeFailure, setIntakeFailure] = useState<{ message: string; fields: FieldErrors } | null>(null);

  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  // Debounce the owner search so typing does not fire a request per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => setOwnerQuery(ownerSearch.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [ownerSearch]);

  const ownerParams = new URLSearchParams({ is_active: "1", per_page: String(OWNER_PAGE_SIZE) });
  if (ownerQuery) ownerParams.set("search", ownerQuery);
  const owners = useApiQuery<ApiListResponse<OwnerRecord>>(step === 1 && ownerMode === "existing" ? `/admin/car-owners?${ownerParams.toString()}` : null);
  const ownerVehicles = useApiQuery<ApiListResponse<VehicleRecord>>(step === 2 && owner ? `/admin/vehicles?owner_id=${owner.id}&per_page=100` : null);

  /** Guards every mutation against double submission (button spam, Enter key repeat). */
  async function runOnce(task: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try { await task(); } finally { inFlight.current = false; setBusy(false); }
  }

  function chooseOwner(next: OwnerRef) {
    // A different customer invalidates the chosen vehicle: it may belong to someone else.
    if (owner?.id !== next.id) setVehicle(null);
    setOwner(next);
  }

  function registerOwner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runOnce(async () => {
      setOwnerFailure(null);
      try {
        const response = await apiJsonRequest<ApiResourceResponse<OwnerRecord>>("/admin/car-owners", "POST", {
          name: ownerForm.name.trim(),
          email: ownerForm.email.trim(),
          password: ownerForm.password,
        });
        chooseOwner({ id: response.data.id, name: response.data.name, email: response.data.email, isNew: true });
        // Drop the temporary password from memory as soon as the account exists.
        setOwnerForm({ name: "", email: "", password: "" });
        setOwnerMode("existing");
        setVehicleMode("new");
        setStep(2);
      } catch (error) {
        setOwnerFailure(toFailure(error));
      }
    });
  }

  function registerVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!owner) return;
    void runOnce(async () => {
      setVehicleFailure(null);
      try {
        const response = await apiJsonRequest<ApiResourceResponse<VehicleRecord>>("/admin/vehicles", "POST", {
          owner_id: owner.id,
          license_plate: vehicleForm.license_plate.trim(),
          brand: vehicleForm.brand.trim(),
          model: vehicleForm.model.trim(),
          production_year: vehicleForm.production_year ? Number(vehicleForm.production_year) : null,
          color: vehicleForm.color.trim() || null,
        });
        const created = response.data;
        setVehicle({ id: created.id, license_plate: created.license_plate, brand: created.brand, model: created.model, production_year: created.production_year, color: created.color, isNew: true });
        setVehicleForm({ license_plate: "", brand: "", model: "", production_year: "", color: "" });
        setVehicleMode("existing");
        ownerVehicles.reload();
        setStep(3);
      } catch (error) {
        setVehicleFailure(toFailure(error));
      }
    });
  }

  function createRepairOrder() {
    if (!vehicle || !intake.received_at) return;
    void runOnce(async () => {
      setIntakeFailure(null);
      try {
        const response = await apiJsonRequest<ApiResourceResponse<RepairOrderRecord>>("/admin/repair-orders", "POST", {
          vehicle_id: vehicle.id,
          received_at: new Date(intake.received_at).toISOString(),
          diagnosis: intake.diagnosis.trim() || null,
        });
        onCreated(response.data);
      } catch (error) {
        setIntakeFailure(toFailure(error));
      }
    });
  }

  const savedNotice = [owner?.isNew ? `Car Owner ${owner.name}` : null, vehicle?.isNew ? `Vehicle ${vehicle.license_plate}` : null].filter(Boolean).join(" and ");
  const canOpen = (target: Step) => target === 1 || (target === 2 && owner !== null) || (target >= 3 && owner !== null && vehicle !== null);
  const ownerRows = owners.data?.data ?? [];
  const vehicleRows = ownerVehicles.data?.data ?? [];

  return (
    <Modal title="Vehicle Intake" description="Receive a customer and their vehicle, then open a Repair Order." onClose={() => { if (!busy) onClose(); }} wide>
      <div className="space-y-6">
        <ol className="grid grid-cols-4 gap-2" aria-label="Intake progress">
          {STEPS.map(({ step: target, label }) => {
            const done = target < step;
            const current = target === step;
            return (
              <li key={target}>
                <button type="button" disabled={!canOpen(target) || busy} onClick={() => setStep(target)} aria-current={current ? "step" : undefined} className="group flex w-full flex-col items-start gap-1.5 text-left disabled:cursor-not-allowed">
                  <span className={`h-1.5 w-full rounded-full ${done || current ? "bg-blue-600" : "bg-slate-200"}`} />
                  <span className={`flex items-center gap-1.5 text-xs font-semibold ${current ? "text-blue-700" : done ? "text-slate-700" : "text-slate-400"}`}>
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${done ? "bg-blue-600 text-white" : current ? "border-2 border-blue-600 text-blue-700" : "border border-slate-300 text-slate-400"}`}>{done ? <Check size={12} /> : target}</span>
                    <span className="hidden sm:inline">{label}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        {step === 1 && (
          <section className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Customer information</h3>
              <p className="text-sm text-slate-500">Find the Car Owner, or register a new customer on the spot.</p>
            </div>
            {owner && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3">
                <div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{owner.name}{owner.isNew && <NewBadge />}</p><p className="truncate text-xs text-slate-500">{owner.email}</p></div>
                <span className="shrink-0 text-xs font-semibold text-blue-700">Selected</span>
              </div>
            )}
            <ModeToggle value={ownerMode} onChange={(mode) => { setOwnerMode(mode); setOwnerFailure(null); }} options={[{ value: "existing", label: "Existing Car Owner" }, { value: "new", label: "+ Register New Car Owner" }]} />

            {ownerMode === "existing" ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input type="search" value={ownerSearch} onChange={(event) => setOwnerSearch(event.target.value)} placeholder="Search by name or email" aria-label="Search Car Owners" autoComplete="off" className={`${inputClass} pl-9`} />
                </div>
                {owners.error && <Alert message={owners.error} />}
                <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
                  {owners.loading && !owners.data ? (
                    <p className="flex items-center justify-center px-4 py-8 text-sm text-slate-500"><LoaderCircle size={16} className="mr-2 animate-spin" />Loading Car Owners…</p>
                  ) : ownerRows.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-slate-500">{ownerQuery ? `No active Car Owner matches "${ownerQuery}".` : "No active Car Owners yet."} <button type="button" onClick={() => setOwnerMode("new")} className="font-semibold text-blue-700 hover:underline">Register a new one</button></p>
                  ) : (
                    <ul className="divide-y divide-slate-100" role="listbox" aria-label="Active Car Owners">
                      {ownerRows.map((row) => {
                        const selected = owner?.id === row.id;
                        return (
                          <li key={row.id} role="option" aria-selected={selected}>
                            <button type="button" onClick={() => chooseOwner({ id: row.id, name: row.name, email: row.email, isNew: false })} className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${selected ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                              <span className="min-w-0"><span className="block text-sm font-medium text-slate-800">{row.name}</span><span className="block truncate text-xs text-slate-500">{row.email}</span></span>
                              <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500">{row.vehicles_count !== undefined && `${row.vehicles_count} vehicle${row.vehicles_count === 1 ? "" : "s"}`}{selected && <Check size={16} className="text-blue-600" />}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                {(owners.data?.meta?.total ?? 0) > OWNER_PAGE_SIZE && <p className="text-xs text-slate-500">Showing the first {OWNER_PAGE_SIZE} of {owners.data?.meta?.total} matches. Type to narrow the list.</p>}
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button type="button" disabled={!owner} onClick={() => setStep(2)} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">Continue <ArrowRight size={16} /></button>
                </div>
              </div>
            ) : (
              <form onSubmit={registerOwner} className="space-y-4" autoComplete="off">
                {ownerFailure && <Alert message={ownerFailure.message} />}
                <Field label="Full name" error={ownerFailure?.fields.name}><input required minLength={2} maxLength={255} value={ownerForm.name} onChange={(event) => setOwnerForm((form) => ({ ...form, name: event.target.value }))} placeholder="e.g. I Made Bagus" autoComplete="off" className={inputClass} /></Field>
                <Field label="Email address" error={ownerFailure?.fields.email}><input required type="email" maxLength={255} value={ownerForm.email} onChange={(event) => setOwnerForm((form) => ({ ...form, email: event.target.value }))} placeholder="customer@example.com" autoComplete="off" className={inputClass} /></Field>
                <Field label="Temporary password" error={ownerFailure?.fields.password}><input required type="password" minLength={8} maxLength={255} value={ownerForm.password} onChange={(event) => setOwnerForm((form) => ({ ...form, password: event.target.value }))} placeholder="At least 8 characters" autoComplete="new-password" className={inputClass} /></Field>
                <p className="text-xs text-slate-500">Share the temporary password with the customer so they can sign in to the customer portal.</p>
                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => { setOwnerMode("existing"); setOwnerFailure(null); }} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
                  <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}Register & continue</button>
                </div>
              </form>
            )}
          </section>
        )}

        {step === 2 && owner && (
          <section className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Vehicle information</h3>
              <p className="text-sm text-slate-500">Vehicles registered to <span className="font-medium text-slate-700">{owner.name}</span>.</p>
            </div>
            <ModeToggle value={vehicleMode} onChange={(mode) => { setVehicleMode(mode); setVehicleFailure(null); }} options={[{ value: "existing", label: "Existing Vehicle" }, { value: "new", label: "+ Register New Vehicle" }]} />

            {vehicleMode === "existing" ? (
              <div className="space-y-3">
                {ownerVehicles.error && <Alert message={ownerVehicles.error} />}
                {ownerVehicles.loading && !ownerVehicles.data ? (
                  <p className="flex items-center justify-center rounded-xl border border-slate-200 px-4 py-8 text-sm text-slate-500"><LoaderCircle size={16} className="mr-2 animate-spin" />Loading vehicles…</p>
                ) : vehicleRows.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">{owner.name} has no registered vehicles. <button type="button" onClick={() => setVehicleMode("new")} className="font-semibold text-blue-700 hover:underline">Register their vehicle</button></p>
                ) : (
                  <ul className="grid gap-2 sm:grid-cols-2" role="listbox" aria-label="Owner vehicles">
                    {vehicleRows.map((row) => {
                      const selected = vehicle?.id === row.id;
                      return (
                        <li key={row.id} role="option" aria-selected={selected}>
                          <button type="button" onClick={() => setVehicle({ ...row, isNew: vehicle?.id === row.id ? vehicle.isNew : false })} className={`flex w-full items-start justify-between gap-3 rounded-xl border p-4 text-left transition ${selected ? "border-blue-500 bg-blue-50/60 ring-2 ring-blue-100" : "border-slate-200 hover:border-blue-200"}`}>
                            <span>
                              <span className="block text-sm font-semibold tracking-wide text-slate-900">{row.license_plate}{selected && vehicle?.isNew && <NewBadge />}</span>
                              <span className="block text-sm text-slate-600">{row.brand} {row.model}</span>
                              <span className="block text-xs text-slate-500">{vehicleYearColor(row)}</span>
                            </span>
                            {selected && <Check size={18} className="shrink-0 text-blue-600" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className="flex justify-between gap-2 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"><ArrowLeft size={16} />Back</button>
                  <button type="button" disabled={!vehicle} onClick={() => setStep(3)} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">Continue <ArrowRight size={16} /></button>
                </div>
              </div>
            ) : (
              <form onSubmit={registerVehicle} className="space-y-4" autoComplete="off">
                {vehicleFailure && <Alert message={vehicleFailure.message} />}
                {vehicleFailure?.fields.owner_id && <Alert message={vehicleFailure.fields.owner_id.join(" ")} />}
                <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Owner: <span className="font-semibold text-slate-800">{owner.name}</span> · {owner.email}</div>
                <Field label="License plate" error={vehicleFailure?.fields.license_plate}><input required maxLength={20} value={vehicleForm.license_plate} onChange={(event) => setVehicleForm((form) => ({ ...form, license_plate: event.target.value.toUpperCase() }))} placeholder="e.g. DK 1234 AB" autoComplete="off" className={`${inputClass} uppercase tracking-wide`} /></Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Brand" error={vehicleFailure?.fields.brand}><input required maxLength={100} value={vehicleForm.brand} onChange={(event) => setVehicleForm((form) => ({ ...form, brand: event.target.value }))} placeholder="e.g. Toyota" autoComplete="off" className={inputClass} /></Field>
                  <Field label="Model" error={vehicleFailure?.fields.model}><input required maxLength={100} value={vehicleForm.model} onChange={(event) => setVehicleForm((form) => ({ ...form, model: event.target.value }))} placeholder="e.g. Avanza" autoComplete="off" className={inputClass} /></Field>
                  <Field label="Production year" optional error={vehicleFailure?.fields.production_year}><input type="number" min={1886} max={MAX_YEAR} value={vehicleForm.production_year} onChange={(event) => setVehicleForm((form) => ({ ...form, production_year: event.target.value }))} placeholder={String(MAX_YEAR - 1)} className={inputClass} /></Field>
                  <Field label="Color" optional error={vehicleFailure?.fields.color}><input maxLength={50} value={vehicleForm.color} onChange={(event) => setVehicleForm((form) => ({ ...form, color: event.target.value }))} placeholder="e.g. White" autoComplete="off" className={inputClass} /></Field>
                </div>
                <div className="flex justify-between gap-2 border-t border-slate-100 pt-4">
                  <button type="button" onClick={() => { setVehicleMode("existing"); setVehicleFailure(null); }} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
                  <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}Register & continue</button>
                </div>
              </form>
            )}
          </section>
        )}

        {step === 3 && owner && vehicle && (
          <form onSubmit={(event) => { event.preventDefault(); setStep(4); }} className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Workshop intake</h3>
              <p className="text-sm text-slate-500">Confirm who and what you are receiving, then record the intake.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryCard icon={<UserRound size={14} />} title="Customer" onEdit={() => setStep(1)}><p className="text-sm font-semibold text-slate-900">{owner.name}{owner.isNew && <NewBadge />}</p><p className="text-xs text-slate-500">{owner.email}</p></SummaryCard>
              <SummaryCard icon={<CarFront size={14} />} title="Vehicle" onEdit={() => setStep(2)}><p className="text-sm font-semibold tracking-wide text-slate-900">{vehicle.license_plate}{vehicle.isNew && <NewBadge />}</p><p className="text-xs text-slate-500">{vehicle.brand} {vehicle.model} · {vehicleYearColor(vehicle)}</p></SummaryCard>
            </div>
            <Field label="Received at" error={intakeFailure?.fields.received_at}><input required type="datetime-local" value={intake.received_at} onChange={(event) => setIntake((form) => ({ ...form, received_at: event.target.value }))} className={inputClass} /></Field>
            <Field label="Initial diagnosis" optional error={intakeFailure?.fields.diagnosis}><textarea rows={4} maxLength={10000} value={intake.diagnosis} onChange={(event) => setIntake((form) => ({ ...form, diagnosis: event.target.value }))} placeholder="Customer's complaint or first findings, if already known…" className={inputClass} /></Field>
            <p className="text-xs text-slate-500">Repair items and the service proposal are added after the Repair Order is created.</p>
            <div className="flex justify-between gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"><ArrowLeft size={16} />Back</button>
              <button type="submit" disabled={!intake.received_at} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">Review <ArrowRight size={16} /></button>
            </div>
          </form>
        )}

        {step === 4 && owner && vehicle && (
          <section className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Review & create</h3>
              <p className="text-sm text-slate-500">Check the details. The Repair Order code is generated when you create it.</p>
            </div>
            {intakeFailure && <Alert message={intakeFailure.fields.vehicle_id ? intakeFailure.fields.vehicle_id.join(" ") : intakeFailure.message} />}
            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryCard icon={<UserRound size={14} />} title="Customer">
                <dl className="space-y-1 text-sm"><div><dt className="text-xs text-slate-500">Full name</dt><dd className="font-semibold text-slate-900">{owner.name}{owner.isNew && <NewBadge />}</dd></div><div><dt className="text-xs text-slate-500">Email</dt><dd className="text-slate-700">{owner.email}</dd></div></dl>
              </SummaryCard>
              <SummaryCard icon={<CarFront size={14} />} title="Vehicle">
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                  <div className="col-span-2"><dt className="text-xs text-slate-500">License plate</dt><dd className="font-semibold tracking-wide text-slate-900">{vehicle.license_plate}{vehicle.isNew && <NewBadge />}</dd></div>
                  <div><dt className="text-xs text-slate-500">Brand</dt><dd className="text-slate-700">{vehicle.brand}</dd></div>
                  <div><dt className="text-xs text-slate-500">Model</dt><dd className="text-slate-700">{vehicle.model}</dd></div>
                  <div><dt className="text-xs text-slate-500">Production year</dt><dd className="text-slate-700">{vehicle.production_year ?? "—"}</dd></div>
                  <div><dt className="text-xs text-slate-500">Color</dt><dd className="text-slate-700">{vehicle.color || "—"}</dd></div>
                </dl>
              </SummaryCard>
            </div>
            <SummaryCard icon={<ClipboardList size={14} />} title="Workshop intake">
              <dl className="space-y-2 text-sm">
                <div><dt className="text-xs text-slate-500">Received at</dt><dd className="text-slate-800">{dateTimeLabel(new Date(intake.received_at).toISOString())}</dd></div>
                <div><dt className="text-xs text-slate-500">Initial diagnosis</dt><dd className="whitespace-pre-line text-slate-700">{intake.diagnosis.trim() || "Not recorded yet"}</dd></div>
                <div><dt className="text-xs text-slate-500">Initial status</dt><dd className="text-slate-700">Pending Diagnosis</dd></div>
              </dl>
            </SummaryCard>
            <div className="flex flex-col-reverse justify-between gap-2 border-t border-slate-100 pt-4 sm:flex-row">
              <button type="button" disabled={busy} onClick={() => setStep(3)} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"><ArrowLeft size={16} />Back to edit</button>
              <button type="button" disabled={busy} onClick={createRepairOrder} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />}{intakeFailure ? "Retry: Create Repair Order" : "Create Repair Order"}</button>
            </div>
          </section>
        )}

        {savedNotice && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">Already saved: {savedNotice}. Closing this window keeps them; they will not be registered again if you retry.</p>}
      </div>
    </Modal>
  );
}
