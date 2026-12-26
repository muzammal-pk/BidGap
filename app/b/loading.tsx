export default function OwnerJobLoading() {
  return (
    <main className="mx-auto w-full max-w-[1440px] px-6 py-6" aria-busy="true">
      <p className="text-sm text-muted-foreground">Loading your jobs…</p>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3" aria-hidden="true">
        <div className="h-24 rounded-lg border border-border bg-card" />
        <div className="h-24 rounded-lg border border-border bg-card" />
        <div className="h-24 rounded-lg border border-border bg-card" />
      </div>
    </main>
  );
}
