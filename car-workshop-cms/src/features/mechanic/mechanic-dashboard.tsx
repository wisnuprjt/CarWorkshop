"use client";

import Link from "next/link";
import { ArrowRight, Wrench } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status-badge";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { useApiQuery } from "@/lib/api/use-api-query";
import { dateLabel, humanize } from "@/lib/utils/format";
import type { ApiListResponse } from "@/types/api";
import { currentAssignment, type MechanicJob } from "./types";

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function MechanicDashboard() {
  const jobs = useApiQuery<ApiListResponse<MechanicJob>>("/mechanic/jobs?per_page=100", { live: true });
  const all = jobs.data?.data ?? [];
  const byStatus = (status: string) => all.filter((job) => currentAssignment(job)?.status === status);
  const toStart = byStatus("assigned");
  const inProgress = byStatus("in_progress");
  const done = byStatus("done");
  const focus = inProgress[0];
  const focusAssignment = focus ? currentAssignment(focus) : undefined;
  const upNext = [...inProgress.slice(1), ...toStart].slice(0, 5);

  const summary = jobs.data
    ? inProgress.length + toStart.length === 0
      ? "Your bench is clear. New assignments from the admin appear here automatically."
      : `${plural(inProgress.length, "job")} in progress and ${plural(toStart.length, "job")} waiting to be started.`
    : "Your assigned jobs at a glance.";

  const stats = [
    { label: "To start", value: toStart.length, hint: "Assigned, not started" },
    { label: "In progress", value: inProgress.length, hint: "Started by you" },
    { label: "Completed", value: done.length, hint: "Finished assignments" },
  ];

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Mechanic portal"
        title="My Workbench"
        description={summary}
        action={<Link href="/mechanic/jobs" className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800">Open my jobs<ArrowRight size={16} /></Link>}
      />
      {jobs.error && <ErrorBanner message={jobs.error} onRetry={jobs.reload} />}
      {jobs.loading && !jobs.data ? <LoadingBlock label="Loading your jobs…" /> : (
        <>
          <dl className="grid grid-cols-3 divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {stats.map((stat) => (
              <div key={stat.label} className="px-4 py-4 sm:px-6">
                <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{stat.label}</dt>
                <dd className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-950">{stat.value}</dd>
                <p className="mt-0.5 hidden text-xs text-slate-500 sm:block">{stat.hint}</p>
              </div>
            ))}
          </dl>

          {focus && (
            <section aria-labelledby="focus-heading" className="space-y-3">
              <h2 id="focus-heading" className="text-base font-bold text-slate-900">Working on</h2>
              <Link href="/mechanic/jobs" className="relative grid gap-5 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] sm:items-center">
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-blue-600" />
                {focus.repair_order?.vehicle && <VehicleIllustration vehicle={focus.repair_order.vehicle} size="lg" />}
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={focusAssignment?.status ?? focus.status} />
                    {focus.job_type === "rework" && <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Rework</span>}
                  </div>
                  <p className="font-display text-xl font-bold text-slate-950">{focus.title}</p>
                  {focus.description && <p className="line-clamp-2 text-sm text-slate-600">{focus.description}</p>}
                  <p className="text-xs text-slate-500">
                    <span className="font-mono">{focus.job_code}</span> · <span className="font-mono">{focus.repair_order?.code}</span>
                    {focus.repair_order?.vehicle && ` · ${focus.repair_order.vehicle.license_plate} · ${focus.repair_order.vehicle.brand} ${focus.repair_order.vehicle.model}`}
                    {focusAssignment?.started_at && ` · started ${dateLabel(focusAssignment.started_at)}`}
                  </p>
                </div>
              </Link>
            </section>
          )}

          <section aria-labelledby="next-heading" className="space-y-3">
            <h2 id="next-heading" className="text-base font-bold text-slate-900">{focus ? "Up next" : "Your queue"}</h2>
            {upNext.length === 0 ? (
              <EmptyState icon={Wrench} title={focus ? "Nothing else queued" : "Nothing on your bench"} description="New assignments from the admin will appear here." />
            ) : (
              <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {upNext.map((job) => (
                  <li key={job.id}>
                    <Link href="/mechanic/jobs" className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
                      <div className="flex min-w-0 items-center gap-4">
                        {job.repair_order?.vehicle && <VehicleIllustration vehicle={job.repair_order.vehicle} size="sm" />}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{job.title}</p>
                          <p className="truncate text-xs text-slate-500"><span className="font-mono">{job.job_code}</span> · {humanize(job.job_type)} · {job.repair_order?.code} · {job.repair_order?.vehicle?.license_plate}</p>
                        </div>
                      </div>
                      <StatusBadge status={currentAssignment(job)?.status ?? job.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
