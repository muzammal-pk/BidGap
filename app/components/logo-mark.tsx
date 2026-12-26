export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <polygon points="16,2 29,9 16,16 3,9" fill="var(--bidgap-brand-wash)" />
      <polygon points="3,9 16,16 16,29 3,22" fill="var(--bidgap-brand)" />
      <polygon points="16,16 29,9 29,22 16,29" fill="var(--bidgap-brand-strong)" />
      <polygon points="16,16 22,19.2 22,25.2 16,22" fill="#14b8a6" />
    </svg>
  );
}
