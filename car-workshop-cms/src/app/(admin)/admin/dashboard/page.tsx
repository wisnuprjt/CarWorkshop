import Link from "next/link";
import { Suspense } from "react";
import { AlertCircle, ArrowRight, ArrowUpRight, CarFront, FileText, Plus, Users, Wrench, type LucideIcon } from "lucide-react";
import { LivePageRefresh } from "@/components/layouts/live-page-refresh";
import { StatusBadge } from "@/components/ui/status-badge";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { serverApiRequest } from "@/lib/api/server";
import { dateLabel } from "@/lib/utils/format";

type PaginationMeta = { current_page: number; per_page: number; total: number; last_page: number };
type ApiList<T> = { success: boolean; message?: string; data: T[]; meta?: PaginationMeta };
type VehicleSummary = { id: number; license_plate: string; brand: string; model: string; production_year?: number | null; color?: string | null; owner?: { id: number; name: string } | null };
type RepairOrderSummary = { id: number; code: string; status: string; received_at: string; vehicle?: VehicleSummary | null };
type CountResult = { total: number | null; error: boolean };

/** Open Repair Order stages in lifecycle order; `admin` marks the stages waiting on the workshop. */
const PIPELINE: { status: string; label: string; admin: boolean; hint: string }[] = [
  { status: "pending_diagnosis", label: "Pending diagnosis", admin: true, hint: "Diagnose and prepare the proposal" },
  { status: "awaiting_approval", label: "Awaiting approval", admin: false, hint: "Waiting for the car owner" },
  { status: "approved", label: "Approved", admin: true, hint: "Assign mechanics to the jobs" },
  { status: "in_progress", label: "In progress", admin: false, hint: "Mechanics are working" },
  { status: "ready_for_inspection", label: "Ready for inspection", admin: false, hint: "Waiting for the owner's inspection" },
  { status: "rework_required", label: "Rework required", admin: true, hint: "Create rework jobs for complaints" },
];

async function getCount(path: string): Promise<CountResult> {
  try {
    const response = await serverApiRequest<ApiList<unknown>>(path);
    return { total: response.meta?.total ?? response.data?.length ?? 0, error: false };
  } catch {
    return { total: null, error: true };
  }
}

async function getRecentRepairOrders(): Promise<{ rows: RepairOrderSummary[]; error: boolean }> {
  try {
    const response = await serverApiRequest<ApiList<RepairOrderSummary>>("/admin/repair-orders?page=1&per_page=6");
    return { rows: response.data ?? [], error: false };
  } catch {
    return { rows: [], error: true };
  }
}

function numberLabel(value: number | null): string {
  return value === null ? "—" : new Intl.NumberFormat("en-US").format(value);
}

export default function AdminDashboardPage() {
  return (
    <>
      <LivePageRefresh />
      <Suspense fallback={<DashboardSkeleton />}>
        <AdminDashboardContent />
      </Suspense>
    </>
  );
}

async function AdminDashboardContent() {
  const [stages, totals, recent] = await Promise.all([
    Promise.all(PIPELINE.map((stage) => getCount(`/admin/repair-orders?status=${stage.status}&per_page=1`))),
    Promise.all([
      getCount("/admin/repair-orders?per_page=1"),
      getCount("/admin/vehicles?per_page=1"),
      getCount("/admin/car-owners?per_page=1"),
      getCount("/admin/jobs?status=in_progress&per_page=1"),
      getCount("/admin/jobs?status=pending&per_page=1"),
    ]),
    getRecentRepairOrders(),
  ]);
  const [repairOrders, vehicles, owners, jobsInProgress, jobsUnassigned] = totals;
  const hasError = [...stages, ...totals].some((item) => item.error) || recent.error;
  const openTotal = stages.reduce((sum, stage) => sum + (stage.total ?? 0), 0);
  const needsAction = PIPELINE.reduce((sum, stage, index) => sum + (stage.admin ? stages[index].total ?? 0 : 0), 0);

  const glance: { label: string; value: number | null; href: string; icon: LucideIcon }[] = [
    { label: "Jobs in progress", value: jobsInProgress.total, href: "/admin/jobs", icon: Wrench },
    { label: "Jobs waiting for a mechanic", value: jobsUnassigned.total, href: "/admin/jobs", icon: Wrench },
    { label: "Repair orders, all time", value: repairOrders.total, href: "/admin/repair-orders", icon: FileText },
    { label: "Registered vehicles", value: vehicles.total, href: "/admin/vehicles", icon: CarFront },
    { label: "Car owner accounts", value: owners.total, href: "/admin/car-owners", icon: Users },
  ];

  return (
    <div className="space-y-9">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-blue-600">Workshop operations</p>
          <h1 className="mt-2 text-[1.75rem] font-bold leading-tight text-slate-950">Workshop overview</h1>
          <p className="mt-2 text-[15px] leading-6 text-slate-500">
            {openTotal === 0 ? "No repair orders are open right now." : <><span className="font-semibold text-slate-800">{numberLabel(openTotal)}</span> open repair orders, <span className="font-semibold text-slate-800">{numberLabel(needsAction)}</span> waiting on the workshop.</>}
          </p>
        </div>
        <Link href="/admin/repair-orders" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"><Plus size={16} /> New repair order</Link>
      </div>

      {hasError && <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><AlertCircle size={17} className="mt-0.5 shrink-0" />Some figures could not be loaded from the API. Check that Laravel is running, then refresh.</div>}

      <section aria-labelledby="pipeline-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="pipeline-heading" className="text-base font-bold text-slate-900">Repair order pipeline</h2>
          <Link href="/admin/repair-orders" className="text-sm font-medium text-slate-500 hover:text-slate-900">All repair orders</Link>
        </div>
        {openTotal > 0 && (
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            {PIPELINE.map((stage, index) => {
              const value = stages[index].total ?? 0;
              return value > 0 ? <span key={stage.status} style={{ width: `${(value / openTotal) * 100}%` }} className={`border-r-2 border-[var(--background)] last:border-r-0 ${stage.admin ? "bg-blue-600" : "bg-slate-400"}`} /> : null;
            })}
          </div>
        )}
        <ol className="mt-4 grid overflow-hidden rounded-2xl border border-slate-200 bg-white sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          {PIPELINE.map((stage, index) => {
            const value = stages[index].total;
            const waiting = stage.admin && (value ?? 0) > 0;
            return (
              <li key={stage.status} className="border-b border-slate-200 p-5 sm:border-r 2xl:border-b-0 [&:nth-child(6)]:border-r-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-slate-400">{String(index + 1).padStart(2, "0")}</span>
                  {waiting && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">Needs action</span>}
                </div>
                <p className={`mt-3 font-[family-name:var(--font-display)] text-3xl font-bold tabular-nums ${waiting ? "text-blue-600" : "text-slate-900"}`}>{numberLabel(value)}</p>
                <p className="mt-1 text-sm font-medium text-slate-800">{stage.label}</p>
                <p className="mt-0.5 text-xs leading-5 text-slate-500">{stage.hint}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
        <section aria-labelledby="recent-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="recent-heading" className="text-base font-bold text-slate-900">Recently received</h2>
            <Link href="/admin/repair-orders" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900">View all <ArrowRight size={14} /></Link>
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {recent.rows.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-slate-500">No vehicles have been received yet. New repair orders will appear here.</p>
            ) : (
              <ul className="divide-y divide-slate-200">
                {recent.rows.map((row) => (
                  <li key={row.id} className="flex items-center gap-4 px-5 py-3.5">
                    {row.vehicle && <VehicleIllustration vehicle={row.vehicle} size="sm" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{row.vehicle ? `${row.vehicle.brand} ${row.vehicle.model}` : "Vehicle unavailable"} <span className="font-normal text-slate-500">· {row.vehicle?.license_plate}</span></p>
                      <p className="mt-0.5 truncate text-xs text-slate-500"><span className="font-mono">{row.code}</span> · {row.vehicle?.owner?.name ?? "—"} · received {dateLabel(row.received_at)}</p>
                    </div>
                    <StatusBadge status={row.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section aria-labelledby="glance-heading">
          <h2 id="glance-heading" className="text-base font-bold text-slate-900">At a glance</h2>
          <ul className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {glance.map(({ label, value, href, icon: Icon }) => (
              <li key={label}>
                <Link href={href} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50">
                  <Icon size={16} strokeWidth={1.8} className="text-slate-400" />
                  <span className="flex-1 text-sm text-slate-600">{label}</span>
                  <span className="font-[family-name:var(--font-display)] text-lg font-bold tabular-nums text-slate-900">{numberLabel(value)}</span>
                  <ArrowUpRight size={14} className="text-slate-300 transition-colors group-hover:text-slate-600" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-9" role="status" aria-label="Loading dashboard">
      <div className="space-y-3 border-b border-slate-200 pb-6">
        <div className="h-3 w-32 animate-pulse rounded bg-slate-100" />
        <div className="h-8 w-72 animate-pulse rounded bg-slate-100" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-slate-100" />
      </div>
      <div className="grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-36 bg-white p-5"><div className="mt-6 h-8 w-12 animate-pulse rounded bg-slate-100" /><div className="mt-3 h-3 w-28 animate-pulse rounded bg-slate-100" /></div>)}
      </div>
      <div className="grid gap-8 xl:grid-cols-[1.7fr_0.8fr]">
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
