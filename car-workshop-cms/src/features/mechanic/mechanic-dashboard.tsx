"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock3, Wrench, type LucideIcon } from "lucide-react";
import { EmptyState, ErrorBanner, LoadingBlock, PageHeader } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/ui/status-badge";
import { VehicleIllustration } from "@/components/vehicles/vehicle-illustration";
import { useApiQuery } from "@/lib/api/use-api-query";
import { humanize } from "@/lib/utils/format";
import type { ApiListResponse } from "@/types/api";
import { currentAssignment, type MechanicJob } from "./types";

function StatCard({ label, value, hint, icon: Icon }: { label: string; value: number; hint: string; icon: LucideIcon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon size={20} /></span>
      <p className="mt-4 text-sm font-semibold text-slate-800">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

export function MechanicDashboard() {
  const jobs = useApiQuery<ApiListResponse<MechanicJob>>("/mechanic/jobs?per_page=100", { live: true });
  const all = jobs.data?.data ?? [];
  const byStatus = (status: string) => all.filter((job) => currentAssignment(job)?.status === status);
  const toStart = byStatus("assigned");
  const inProgress = byStatus("in_progress");
  const done = byStatus("done");
  const upNext = [...inProgress, ...toStart].slice(0, 5);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Mechanic portal"
        title="My Workbench"
        description="Your assigned jobs at a glance."
        action={<Link href="/mechanic/jobs" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Open my jobs<ArrowRight size={16} /></Link>}
      />
      {jobs.error && <ErrorBanner message={jobs.error} onRetry={jobs.reload} />}
      {jobs.loading && !jobs.data ? <LoadingBlock label="Loading your jobs…" /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="To Start" value={toStart.length} hint="Assigned to you, not started" icon={Wrench} />
            <StatCard label="In Progress" value={inProgress.length} hint="Assignments you have started" icon={Clock3} />
            <StatCard label="Completed" value={done.length} hint="Assignments you finished" icon={CheckCircle2} />
          </div>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">Up next</h2>
            {upNext.length === 0 ? (
              <EmptyState icon={Wrench} title="Nothing on your bench" description="New assignments from the admin will appear here." />
            ) : (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {upNext.map((job) => (
                  <li key={job.id}>
                    <Link href="/mechanic/jobs" className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                      <div className="flex min-w-0 items-center gap-3">
                        {job.repair_order?.vehicle && <VehicleIllustration vehicle={job.repair_order.vehicle} size="sm" />}
                        <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{job.title}</p>
                        <p className="text-xs text-slate-500">{job.job_code} · {humanize(job.job_type)} · {job.repair_order?.code} · {job.repair_order?.vehicle?.license_plate}</p>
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
