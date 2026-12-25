import { CarFront, ClipboardCheck, FileText } from "lucide-react";
const cards = [
  { label: "My Vehicles", description: "Vehicles registered to your account", icon: CarFront },
  { label: "Active Repairs", description: "Vehicles currently at the workshop", icon: ClipboardCheck },
  { label: "My Invoices", description: "Your completed repair invoices", icon: FileText },
];
export default function OwnerDashboardPage() {
  return <div className="space-y-7"><div><p className="text-sm font-medium text-blue-600">Customer portal</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">My Garage</h1><p className="mt-1 text-sm text-slate-500">Track your vehicles and workshop services.</p></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(({ label, description, icon: Icon }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon size={20} /></span><p className="mt-4 text-sm font-semibold text-slate-800">{label}</p><p className="mt-1 text-xs text-slate-500">{description}</p><p className="mt-4 text-xs text-slate-400">Live data integration pending</p></div>)}</div><div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8"><div className="flex items-center gap-2 text-slate-800"><CarFront size={19} /><h2 className="text-sm font-semibold">Vehicle repair progress</h2></div><p className="mt-2 text-sm text-slate-500">Your vehicle cards and repair timelines will appear here once connected to the API.</p></div></div>;
}
