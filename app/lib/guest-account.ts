const GUEST_EMAIL = /^guest-[0-9a-f-]{36}@example\.com$/i;

export function createGuestCredentials() {
  const id = crypto.randomUUID();
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const password = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return {
    email: `guest-${id}@example.com`,
    password,
  };
}

export function isGuestEmail(email: string | null | undefined) {
  return Boolean(email && GUEST_EMAIL.test(email.trim()));
}

export function visibleAccountEmail(email: string | null | undefined) {
  const trimmed = email?.trim() || null;
  if (!trimmed || isGuestEmail(trimmed)) return null;
  return trimmed;
}
