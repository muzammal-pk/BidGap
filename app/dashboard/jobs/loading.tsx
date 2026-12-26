export default function JobsLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <p className="text-sm text-muted-foreground">Loading your jobs…</p>
      <div className="h-12 rounded-2xl border border-border bg-card" aria-hidden="true" />
      <div className="h-72 rounded-2xl border border-border bg-card" aria-hidden="true" />
    </div>
  );
}
