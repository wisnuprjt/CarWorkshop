export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Module foundation</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>
      <p className="mt-6 inline-flex rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600">API integration pending</p>
    </section>
  );
}
