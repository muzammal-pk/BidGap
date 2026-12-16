"use client";

export default function QuoteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto w-full max-w-[1440px] px-6 py-10">
      <h1 className="text-2xl font-semibold">The client quote did not load</h1>
      <p className="mt-3">{error.message || "Something went wrong while reading this share link."}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex min-h-11 cursor-pointer touch-manipulation items-center rounded-md bg-primary px-4 font-semibold text-on-primary transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Try again
      </button>
    </main>
  );
}
