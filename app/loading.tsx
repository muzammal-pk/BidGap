export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-[1440px] px-6 py-6">
      <p className="text-sm text-muted-foreground">Loading the Oak Street scope…</p>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3" aria-hidden="true">
        <div className="h-24 rounded-lg border border-slate-200/90 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.06),0_8px_24px_-4px_rgba(15,23,42,0.08)]" />
        <div className="h-24 rounded-lg border border-slate-200/90 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.06),0_8px_24px_-4px_rgba(15,23,42,0.08)]" />
        <div className="h-24 rounded-lg border border-slate-200/90 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.06),0_8px_24px_-4px_rgba(15,23,42,0.08)]" />
      </div>
    </main>
  );
}
