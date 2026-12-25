"use client";

import Link from "next/link";
import { ArrowRight, BellRing, CarFront } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status-badge";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateLabel, money } from "@/lib/utils/format";
import type { ApiListResponse } from "@/types/api";
import { ACTIVE_REPAIR_STATUSES, OWNER_ACTION_STATUSES, type OwnerInvoice, type OwnerRepairOrder, type OwnerVehicle } from "./types";

const ACTION_COPY: Record<string, { label: string; cta: string }> = {
  awaiting_approval: { label: "The workshop sent a service proposal for your approval.", cta: "Review proposal" },
  ready_for_inspection: { label: "The repair is finished and ready for your inspection.", cta: "Inspect vehicle" },
};

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function OwnerDashboard() {
  const vehicles = useApiQuery<ApiListResponse<OwnerVehicle>>("/owner/vehicles", { live: true });
  const repairOrders = useApiQuery<ApiListResponse<OwnerRepairOrder>>("/owner/repair-orders?per_page=100", { live: true });
  const invoices = useApiQuery<ApiListResponse<OwnerInvoice>>("/owner/invoices?per_page=5", { live: true });

  const loading = vehicles.loading || repairOrders.loading || invoices.loading;
  const error = vehicles.error || repairOrders.error || invoices.error;
  const orders = repairOrders.data?.data ?? [];
  const vehicleRows = vehicles.data?.data ?? [];
  const invoiceRows = invoices.data?.data ?? [];
  const needsAction = orders.filter((order) => OWNER_ACTION_STATUSES.includes(order.status));
  const activeCount = orders.filter((order) => ACTIVE_REPAIR_STATUSES.includes(order.status)).length;
  const reloadAll = () => { vehicles.reload(); repairOrders.reload(); invoices.reload(); };
  // The API lists newest first, so the first match is each vehicle's latest repair order.
  const latestOrderFor = (vehicleId: number) => orders.find((order) => order.vehicle?.id === vehicleId);

  const summary = repairOrders.data
    ? `${plural(vehicleRows.length, "vehicle")} registered · ${activeCount === 0 ? "nothing in the workshop right now" : `${plural(activeCount, "repair")} in the workshop`}.`
    : "Your vehicles, their repairs and the decisions waiting for you.";

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="Customer portal" title="My Garage" description={summary} />
      {error && <ErrorBanner message={error} onRetry={reloadAll} />}
      {loading && !repairOrders.data ? <LoadingBlock label="Loading your garage…" /> : (
        <>
          <section aria-labelledby="action-heading" className="space-y-3">
            <h2 id="action-heading" className="text-base font-bold text-slate-900">Waiting for you</h2>
            {needsAction.length === 0 ? (
              <p className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600"><BellRing size={17} className="shrink-0 text-slate-400" />Nothing needs your attention. Proposals and finished repairs will show up here.</p>
            ) : (
              <ul className="space-y-3">
                {needsAction.map((order) => (
                  <li key={order.id} className="relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
                    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-blue-600" />
                    {order.vehicle && <VehicleIllustration vehicle={order.vehicle} size="md" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{order.vehicle ? `${order.vehicle.brand} ${order.vehicle.model}` : order.code}</p>
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{ACTION_COPY[order.status]?.label}</p>
                      <p className="mt-1 text-xs text-slate-500"><span className="font-mono">{order.code}</span>{order.vehicle && ` · ${order.vehicle.license_plate}`}{order.status === "awaiting_approval" && order.proposal_total ? ` · proposal ${money(order.proposal_total)}` : ""}</p>
                    </div>
                    <Link href={`/owner/repair-orders?id=${order.id}`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800">
                      {ACTION_COPY[order.status]?.cta}<ArrowRight size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="vehicles-heading" className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 id="vehicles-heading" className="text-base font-bold text-slate-900">Your vehicles</h2>
              <Link href="/owner/vehicles" className="text-sm font-medium text-slate-500 hover:text-slate-900">All vehicles</Link>
            </div>
            {vehicleRows.length === 0 ? (
              <EmptyState icon={CarFront} title="No vehicles yet" description="Vehicles appear here once the workshop registers them to your account." />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {vehicleRows.map((vehicle) => {
                  const latest = latestOrderFor(vehicle.id);
                  return (
                    <li key={vehicle.id}>
                      <Link href={`/owner/vehicles?id=${vehicle.id}`} className="group block rounded-2xl border border-slate-200 bg-white p-3 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-slate-300">
                        <VehicleIllustration vehicle={vehicle} size="lg" />
                        <div className="flex items-start justify-between gap-3 px-2 pb-1 pt-3">
                          <div className="min-w-0">
                            <p className="font-semibold tracking-wide text-slate-950">{vehicle.license_plate}</p>
                            <p className="truncate text-sm text-slate-500">{vehicle.brand} {vehicle.model}{vehicle.production_year ? ` · ${vehicle.production_year}` : ""}</p>
                          </div>
                          {latest ? <StatusBadge status={latest.status} /> : <span className="text-xs text-slate-400">No repairs yet</span>}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="grid gap-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section aria-labelledby="recent-heading" className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 id="recent-heading" className="text-base font-bold text-slate-900">Recent repairs</h2>
                <Link href="/owner/repair-orders" className="text-sm font-medium text-slate-500 hover:text-slate-900">Repair history</Link>
              </div>
              {orders.length === 0 ? (
                <EmptyState title="No repair orders yet" description="When the workshop receives one of your vehicles, its repair order appears here." />
              ) : (
                <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {orders.slice(0, 5).map((order) => (
                    <li key={order.id}>
                      <Link href={`/owner/repair-orders?id=${order.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-slate-50">
                        {order.vehicle && <VehicleIllustration vehicle={order.vehicle} size="sm" />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">{order.vehicle ? `${order.vehicle.brand} ${order.vehicle.model}` : "Vehicle"} <span className="font-normal text-slate-500">· {order.vehicle?.license_plate}</span></p>
                          <p className="text-xs text-slate-500"><span className="font-mono">{order.code}</span> · received {dateLabel(order.received_at)}</p>
                        </div>
                        <StatusBadge status={order.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="invoices-heading" className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 id="invoices-heading" className="text-base font-bold text-slate-900">Latest invoices</h2>
                <Link href="/owner/invoices" className="text-sm font-medium text-slate-500 hover:text-slate-900">All invoices</Link>
              </div>
              {invoiceRows.length === 0 ? (
                <EmptyState title="No invoices yet" description="An invoice is issued when you accept a finished repair." />
              ) : (
                <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {invoiceRows.map((invoice) => (
                    <li key={invoice.id}>
                      <Link href={`/owner/invoices?id=${invoice.id}`} className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
                        <div className="min-w-0">
                          <p className="truncate font-mono text-sm text-slate-900">{invoice.invoice_number}</p>
                          <p className="text-xs text-slate-500">{invoice.repair_order?.vehicle?.license_plate ?? invoice.repair_order?.code} · {dateLabel(invoice.issued_at)}</p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{money(invoice.total)}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
