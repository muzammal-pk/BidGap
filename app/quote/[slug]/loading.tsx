export default function QuoteLoading() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6" aria-busy="true">
      <p className="text-sm text-muted-foreground">Loading the quotation…</p>
      <div className="mt-4 h-80 rounded-2xl border border-border bg-card" aria-hidden="true" />
    </main>
  );
}
