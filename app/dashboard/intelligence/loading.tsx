export default function IntelligenceLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <p className="text-sm text-muted-foreground">Loading scope review…</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3" aria-hidden="true">
        <div className="h-32 rounded-2xl border border-border bg-card" />
        <div className="h-32 rounded-2xl border border-border bg-card" />
        <div className="h-32 rounded-2xl border border-border bg-card" />
      </div>
      <div className="h-72 rounded-2xl border border-border bg-card" aria-hidden="true" />
    </div>
  );
}
