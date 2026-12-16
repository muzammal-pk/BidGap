export default function RateCardLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <p className="text-sm text-muted-foreground">Loading your rate card…</p>
      <div className="h-24 rounded-xl border border-border bg-card" aria-hidden="true" />
      <div className="h-64 rounded-xl border border-border bg-card" aria-hidden="true" />
    </div>
  );
}
