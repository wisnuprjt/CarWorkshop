import { CheckCircle2, Clock3, Wrench } from "lucide-react";
const cards = [
  { label: "Assigned Jobs", description: "Jobs assigned to you", icon: Wrench },
  { label: "In Progress", description: "Assignments you have started", icon: Clock3 },
  { label: "Completed", description: "Your completed assignments", icon: CheckCircle2 },
];
export default function MechanicDashboardPage() {
  return <div className="space-y-7"><div><p className="text-sm font-medium text-blue-600">Mechanic workspace</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">My Work</h1><p className="mt-1 text-sm text-slate-500">View and update your assigned workshop jobs.</p></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(({ label, description, icon: Icon }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon size={20} /></span><p className="mt-4 text-sm font-semibold text-slate-800">{label}</p><p className="mt-1 text-xs text-slate-500">{description}</p><p className="mt-4 text-xs text-slate-400">Live data integration pending</p></div>)}</div><div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8"><h2 className="text-sm font-semibold text-slate-800">Your job assignments</h2><p className="mt-2 text-sm text-slate-500">Assigned jobs will appear here after the mechanic API integration is implemented.</p></div></div>;
}
