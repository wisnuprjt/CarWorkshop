import type { ReactNode } from "react";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";

export type VehicleProfileData = {
  license_plate: string;
  brand: string;
  model: string;
  production_year?: number | null;
  color?: string | null;
};

/**
 * Vehicle identification block for detail panels: illustration plus the recorded vehicle fields.
 * Every value shown comes from the API; missing values say so instead of being guessed.
 */
export function VehicleProfile({ vehicle, details }: { vehicle: VehicleProfileData; details?: { label: string; value: ReactNode }[] }) {
  const rows = [
    { label: "License plate", value: vehicle.license_plate },
    { label: "Year", value: vehicle.production_year ?? "Not recorded" },
    { label: "Colour", value: vehicle.color?.trim() || "Not recorded" },
    ...(details ?? []),
  ];

  return (
    <section aria-label="Vehicle" className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:items-center">
      <figure className="space-y-1.5">
        <VehicleIllustration vehicle={vehicle} size="lg" />
        <figcaption className="text-[11px] leading-4 text-slate-400">Illustration based on the recorded model and colour, not a photo of the vehicle.</figcaption>
      </figure>
      <div className="min-w-0">
        <p className="text-lg font-semibold text-slate-950">{vehicle.brand} {vehicle.model}</p>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {rows.map((row) => (
            <div key={row.label} className="min-w-0">
              <dt className="text-xs text-slate-500">{row.label}</dt>
              <dd className="break-words font-medium text-slate-800">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
