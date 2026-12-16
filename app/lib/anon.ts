import { createClient } from "@aws-amplifygen3/backend-client-js";

/**
 * Publishable-key client. Drops any session cookie or bearer token so a signed-in
 * painter still reads the quote as anon.
 */
function publishableFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.delete("authorization");
  headers.delete("cookie");
  return globalThis.fetch(input, { ...init, headers, credentials: "omit" });
}

export function anonClient() {
  const url = process.env.AMPLIFY_BACKEND_URL?.trim();
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim();
  if (!url || !key) {
    throw new Error("AMPLIFY_BACKEND_URL is not set. Start the app with aws amplifygen3 local run.");
  }
  return createClient(url, key, {
    global: { fetch: publishableFetch },
  });
}
