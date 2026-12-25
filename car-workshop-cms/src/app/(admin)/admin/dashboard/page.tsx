import Link from "next/link";
import { Suspense } from "react";
import {
  Activity,
  ArrowUpRight,
  CarFront,
  ClipboardList,
  FileText,
  Plus,
  Users,
  Wrench,
  AlertCircle,
  type LucideIcon,
} from "lucide-react";
import { LivePageRefresh } from "@/components/layouts/live-page-refresh";
import { serverApiRequest } from "@/lib/api/server";


type PaginationMeta = { current_page: number; per_page: number; total: number; last_page: number };
type ApiList<T> = { success: boolean; message?: string; data: T[]; meta?: PaginationMeta };
type VehicleSummary = { id: number; license_plate: string; brand: string; model: string; owner?: { id: number; name: string } | null };
type RepairOrderSummary = {
  id: number;
  code: string;
  status: string;
  received_at: string;
  vehicle?: VehicleSummary | null;
};
type CountResult = { total: number | null; error: boolean };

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
    const response = await serverApiRequest<ApiList<RepairOrderSummary>>("/admin/repair-orders?page=1&per_page=5");
    return { rows: response.data ?? [], error: false };
  } catch {
    return { rows: [], error: true };
  }
}

function numberLabel(value: number | null): string {
  return value === null ? "—" : new Intl.NumberFormat("en-US").format(value);
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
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

function humanize(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function AdminDashboardContent() {
  const [repairOrders, vehicles, owners, activeJobs, recent] = await Promise.all([
    getCount("/admin/repair-orders?page=1&per_page=1"),
    getCount("/admin/vehicles?page=1&per_page=1"),
    getCount("/admin/car-owners?page=1&per_page=1"),
    getCount("/admin/jobs?status=in_progress&page=1&per_page=1"),
    getRecentRepairOrders(),
  ]);

  const cards = [
    { label: "Repair Orders", value: repairOrders.total, description: "Workshop repair records", icon: ClipboardList, href: "/admin/repair-orders", accent: "bg-blue-50 text-blue-600" },
    { label: "Vehicles", value: vehicles.total, description: "Registered customer vehicles", icon: CarFront, href: "/admin/vehicles", accent: "bg-violet-50 text-violet-600" },
    { label: "Customers", value: owners.total, description: "Car owner accounts", icon: Users, href: "/admin/car-owners", accent: "bg-emerald-50 text-emerald-600" },
    { label: "Jobs in Progress", value: activeJobs.total, description: "Jobs currently being worked on", icon: Activity, href: "/admin/jobs", accent: "bg-amber-50 text-amber-600" },
  ];
  const hasError = [repairOrders, vehicles, owners, activeJobs].some((item) => item.error) || recent.error;

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-blue-600">Overview</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Workshop Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">Monitor your workshop operations from one place.</p>
        </div>
        <Link href="/admin/repair-orders" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Plus size={17} /> Create Repair Order</Link>
      </div>

      {hasError && <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><AlertCircle size={17} className="mt-0.5 shrink-0" />Some dashboard data could not be loaded from the API. Check that Laravel is running and the Admin session is valid, then refresh this page.</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, description, icon: Icon, href, accent }) => (
          <Link key={label} href={href} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
            <div className="flex items-start justify-between"><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent}`}><Icon size={20} /></span><ArrowUpRight size={16} className="text-slate-300 transition group-hover:text-blue-600" /></div>
            <p className="mt-4 text-sm font-semibold text-slate-700">{label}</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">{numberLabel(value)}</p>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.85fr)]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-slate-900">Recent Repair Orders</h2><p className="mt-1 text-xs text-slate-500">Latest vehicles received by the workshop.</p></div><Link href="/admin/repair-orders" className="text-xs font-semibold text-blue-600 hover:text-blue-700">View all</Link></div>
          {recent.rows.length === 0 ? <div className="px-5 py-12 text-center"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500"><ClipboardList size={19} /></div><p className="mt-3 text-sm font-medium text-slate-700">No Repair Orders yet</p><p className="mt-1 text-xs text-slate-500">New workshop records will appear here.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead className="bg-slate-50"><tr><th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Repair Order</th><th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Vehicle</th><th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Customer</th><th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Status</th><th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Received</th></tr></thead><tbody className="divide-y divide-slate-100">{recent.rows.map((row) => <tr key={row.id} className="hover:bg-slate-50/70"><td className="px-5 py-4 text-sm font-semibold text-slate-800">{row.code}</td><td className="px-5 py-4"><p className="text-sm text-slate-700">{row.vehicle ? `${row.vehicle.brand} ${row.vehicle.model}` : "—"}</p><p className="text-xs text-slate-500">{row.vehicle?.license_plate ?? ""}</p></td><td className="px-5 py-4 text-sm text-slate-600">{row.vehicle?.owner?.name ?? "—"}</td><td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(row.status)}`}>{humanize(row.status)}</span></td><td className="px-5 py-4 text-xs text-slate-500">{formatDate(row.received_at)}</td></tr>)}</tbody></table></div>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Wrench size={18} /></span><div><h2 className="text-sm font-semibold text-slate-900">Quick Access</h2><p className="text-xs text-slate-500">Common workshop tasks</p></div></div>
          <div className="mt-5 space-y-2">
            <QuickLink href="/admin/car-owners" title="Manage Car Owners" description="Create and update customer accounts" icon={Users} />
            <QuickLink href="/admin/mechanics" title="Manage Mechanics" description="Manage technician accounts" icon={Wrench} />
            <QuickLink href="/admin/services" title="Manage Services" description="Maintain service catalog and prices" icon={ClipboardList} />
            <QuickLink href="/admin/vehicles" title="Register Vehicle" description="Add a vehicle for a customer" icon={CarFront} />
            <QuickLink href="/admin/invoices" title="View Invoices" description="Review issued workshop invoices" icon={FileText} />
          </div>
        </section>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-7">
      <div className="flex items-end justify-between">
        <div className="space-y-2">
          <div className="h-4 w-24 rounded bg-slate-200" />
          <div className="h-7 w-64 rounded bg-slate-200" />
          <div className="h-4 w-80 rounded bg-slate-100" />
        </div>
        <div className="h-10 w-40 rounded-xl bg-slate-200" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-36 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="h-10 w-10 rounded-xl bg-slate-100" />
            <div className="mt-5 h-4 w-28 rounded bg-slate-200" />
            <div className="mt-2 h-8 w-16 rounded bg-slate-200" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_0.85fr]">
        <div className="h-80 rounded-2xl border border-slate-200 bg-white" />
        <div className="h-80 rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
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

function QuickLink({ href, title, description, icon: Icon }: { href: string; title: string; description: string; icon: LucideIcon }) {
  return <Link href={href} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition hover:border-blue-100 hover:bg-blue-50/50"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-600"><Icon size={17} /></span><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-slate-800">{title}</span><span className="mt-0.5 block text-xs text-slate-500">{description}</span></span><ArrowUpRight size={15} className="shrink-0 text-slate-300" /></Link>;
}
