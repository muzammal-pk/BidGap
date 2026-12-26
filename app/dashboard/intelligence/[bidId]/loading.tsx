export default function IntelligenceJobLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <p className="text-sm text-muted-foreground">Loading scope review…</p>
      <div className="h-40 rounded-2xl border border-border bg-card" aria-hidden="true" />
      <div className="h-56 rounded-2xl border border-border bg-card" aria-hidden="true" />
    </div>
  );
}
