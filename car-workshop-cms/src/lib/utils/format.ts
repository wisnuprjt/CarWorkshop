import { ApiError } from "@/lib/api/errors";

/** Human-readable error text, including Laravel validation or conflict details. */
export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const details = error.errors ? Object.values(error.errors).flat().join(" ") : "";
    return details ? `${error.message}: ${details}` : error.message;
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

/** Money arrives from the API as a decimal string (e.g. "650000.00"); display only, never calculate. */
export function money(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}

export function dateLabel(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

export function dateTimeLabel(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function humanize(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
