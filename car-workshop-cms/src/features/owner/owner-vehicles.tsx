"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CarFront } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader } from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { VehicleProfile } from "@/components/vehicles/vehicle-profile";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateLabel } from "@/lib/utils/format";
import type { ApiListResponse, ApiResourceResponse } from "@/types/api";
import type { OwnerVehicle } from "./types";

export function OwnerVehicles() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedId = Number(searchParams.get("id")) || null;
  const vehicles = useApiQuery<ApiListResponse<OwnerVehicle>>("/owner/vehicles", { live: true });
  const rows = vehicles.data?.data ?? [];
  const select = (id: number | null) => router.replace(id === null ? pathname : `${pathname}?id=${id}`, { scroll: false });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Customer portal" title="My Vehicles" description="Vehicles registered to your account and their repair history." />
      {vehicles.error && <ErrorBanner message={vehicles.error} onRetry={vehicles.reload} />}
      {vehicles.loading && !vehicles.data ? <LoadingBlock label="Loading vehicles…" /> : rows.length === 0 ? (
        <EmptyState icon={CarFront} title="No vehicles yet" description="Ask the workshop to register your vehicle to your account." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((vehicle) => (
            <li key={vehicle.id}>
              <button type="button" onClick={() => select(vehicle.id)} className="w-full rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-blue-200 hover:shadow-md">
                <VehicleIllustration vehicle={vehicle} size="lg" />
                <p className="mt-4 text-lg font-semibold tracking-wide text-slate-950">{vehicle.license_plate}</p>
                <p className="text-sm text-slate-600">{vehicle.brand} {vehicle.model}</p>
                <p className="mt-1 text-xs text-slate-500">{[vehicle.production_year, vehicle.color].filter(Boolean).join(" · ") || "—"}</p>
                <p className="mt-4 text-xs font-medium text-blue-600">{vehicle.repair_orders_count ?? 0} repair order{vehicle.repair_orders_count === 1 ? "" : "s"}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selectedId !== null && <VehicleHistory key={selectedId} id={selectedId} onClose={() => select(null)} />}
    </div>
  );
}

function VehicleHistory({ id, onClose }: { id: number; onClose: () => void }) {
  const detail = useApiQuery<ApiResourceResponse<OwnerVehicle>>(`/owner/vehicles/${id}`, { live: true });
  const vehicle = detail.data?.data;
  const history = vehicle?.repair_orders ?? [];

  return (
    <Modal title={vehicle ? vehicle.license_plate : "Vehicle"} description={vehicle ? `${vehicle.brand} ${vehicle.model} ${vehicle.production_year ?? ""}` : undefined} onClose={onClose}>
      {detail.loading && !vehicle ? <LoadingBlock /> : detail.error ? <ErrorBanner message={detail.error} onRetry={detail.reload} /> : (
        <div className="space-y-3">
          {vehicle && <VehicleProfile vehicle={vehicle} />}
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Repair history</h3>
          {history.length === 0 ? <p className="text-sm text-slate-500">This vehicle has no repair orders yet.</p> : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {history.map((order) => (
                <li key={order.id}>
                  <Link href={`/owner/repair-orders?id=${order.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{order.code}</p>
                      <p className="text-xs text-slate-500">Received {dateLabel(order.received_at)}{order.completed_at ? ` · completed ${dateLabel(order.completed_at)}` : ""}</p>
                    </div>
                    <StatusBadge status={order.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
