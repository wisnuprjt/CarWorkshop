"use client";

import Link from "next/link";
import { ArrowRight, BellRing, CarFront, ClipboardCheck, FileText, type LucideIcon } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status-badge";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateLabel, money } from "@/lib/utils/format";
import type { ApiListResponse } from "@/types/api";
import { ACTIVE_REPAIR_STATUSES, OWNER_ACTION_STATUSES, type OwnerInvoice, type OwnerRepairOrder, type OwnerVehicle } from "./types";

const ACTION_COPY: Record<string, { label: string; cta: string }> = {
  awaiting_approval: { label: "Service proposal waiting for your approval", cta: "Review proposal" },
  ready_for_inspection: { label: "Repair finished, ready for your inspection", cta: "Inspect vehicle" },
};

function StatCard({ label, value, hint, icon: Icon, href }: { label: string; value: number | string; hint: string; icon: LucideIcon; href: string }) {
  return (
    <Link href={href} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon size={20} /></span>
      <p className="mt-4 text-sm font-semibold text-slate-800">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </Link>
  );
}

export function OwnerDashboard() {
  const vehicles = useApiQuery<ApiListResponse<OwnerVehicle>>("/owner/vehicles", { live: true });
  const repairOrders = useApiQuery<ApiListResponse<OwnerRepairOrder>>("/owner/repair-orders?per_page=100", { live: true });
  const invoices = useApiQuery<ApiListResponse<OwnerInvoice>>("/owner/invoices?per_page=5", { live: true });

  const loading = vehicles.loading || repairOrders.loading || invoices.loading;
  const error = vehicles.error || repairOrders.error || invoices.error;
  const orders = repairOrders.data?.data ?? [];
  const needsAction = orders.filter((order) => OWNER_ACTION_STATUSES.includes(order.status));
  const activeCount = orders.filter((order) => ACTIVE_REPAIR_STATUSES.includes(order.status)).length;
  const reloadAll = () => { vehicles.reload(); repairOrders.reload(); invoices.reload(); };

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Customer portal" title="My Garage" description="Track your vehicles, approve proposals and inspect finished repairs." />
      {error && <ErrorBanner message={error} onRetry={reloadAll} />}
      {loading && !repairOrders.data ? <LoadingBlock label="Loading your garage…" /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="My Vehicles" value={vehicles.data?.data.length ?? 0} hint="Registered to your account" icon={CarFront} href="/owner/vehicles" />
            <StatCard label="Active Repairs" value={activeCount} hint="Approved and in the workshop" icon={ClipboardCheck} href="/owner/repair-orders" />
            <StatCard label="Needs Your Action" value={needsAction.length} hint="Proposals and inspections" icon={BellRing} href="/owner/inspections" />
            <StatCard label="My Invoices" value={invoices.data?.meta?.total ?? invoices.data?.data.length ?? 0} hint="Issued after completed repairs" icon={FileText} href="/owner/invoices" />
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">Needs your action</h2>
            {needsAction.length === 0 ? (
              <EmptyState icon={BellRing} title="You're all caught up" description="No proposals or inspections are waiting for you." />
            ) : (
              <ul className="space-y-3">
                {needsAction.map((order) => (
                  <li key={order.id} className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{order.code}</p>
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {order.vehicle ? `${order.vehicle.brand} ${order.vehicle.model} · ${order.vehicle.license_plate}` : "Vehicle"} — {ACTION_COPY[order.status]?.label}
                      </p>
                      {order.status === "awaiting_approval" && order.proposal_total && (
                        <p className="mt-1 text-sm font-medium text-slate-800">Proposal total {money(order.proposal_total)}</p>
                      )}
                    </div>
                    <Link href={`/owner/repair-orders?id=${order.id}`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                      {ACTION_COPY[order.status]?.cta}<ArrowRight size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Recent repair orders</h2>
              <Link href="/owner/repair-orders" className="text-sm font-medium text-blue-600 hover:underline">View all</Link>
            </div>
            {orders.length === 0 ? (
              <EmptyState title="No repair orders yet" description="Repair orders created by the workshop for your vehicles will appear here." />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <ul className="divide-y divide-slate-100">
                  {orders.slice(0, 5).map((order) => (
                    <li key={order.id}>
                      <Link href={`/owner/repair-orders?id=${order.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{order.code}</p>
                          <p className="text-xs text-slate-500">{order.vehicle?.license_plate} · received {dateLabel(order.received_at)}</p>
                        </div>
                        <StatusBadge status={order.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
