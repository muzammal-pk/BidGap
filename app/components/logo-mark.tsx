export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <polygon points="16,2 29,9 16,16 3,9" fill="#bfdbfe" />
      <polygon points="3,9 16,16 16,29 3,22" fill="#2563eb" />
      <polygon points="16,16 29,9 29,22 16,29" fill="#1e40af" />
      <polygon points="16,16 22,19.2 22,25.2 16,22" fill="#ea580c" />
    </svg>
  );
}
