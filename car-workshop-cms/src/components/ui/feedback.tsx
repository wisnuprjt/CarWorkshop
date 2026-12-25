import { AlertCircle, CheckCircle2, Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Page title block: small section label, display heading, one line of task-specific context. */
export function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-blue-600">{eyebrow}</p>
        <h1 className="mt-2 text-[1.75rem] font-bold leading-tight text-slate-950">{title}</h1>
        <p className="mt-2 text-[15px] leading-6 text-slate-500">{description}</p>
      </div>
      {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
    </div>
  );
}

/** Skeleton rows instead of a spinner, so the layout does not jump when data arrives. */
export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <span className="sr-only">{label}</span>
      {[72, 56, 64].map((width) => (
        <div key={width} className="flex items-center gap-4">
          <div className="h-10 w-16 animate-pulse rounded-lg bg-slate-100" />
          <div className="flex-1 space-y-2">
            <div className="h-3 animate-pulse rounded bg-slate-100" style={{ width: `${width}%` }} />
            <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex animate-fade items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <AlertCircle className="mt-0.5 shrink-0" size={16} />
      <p className="flex-1">{message}</p>
      {onRetry && <button type="button" onClick={onRetry} className="font-semibold underline-offset-2 hover:underline">Retry</button>}
    </div>
  );
}

export function SuccessBanner({ message }: { message: ReactNode }) {
  return (
    <div role="status" className="flex animate-fade items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
      <CheckCircle2 className="mt-0.5 shrink-0" size={16} />
      <p className="flex-1">{message}</p>
    </div>
  );
}

export function EmptyState({ title, description, icon: Icon = Inbox }: { title: string; description: string; icon?: LucideIcon }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Icon size={20} strokeWidth={1.8} /></span>
      <p className="mt-4 text-sm font-semibold text-slate-800">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">{description}</p>
    </div>
  );
}
