"use client";

import { createClient } from "@aws-amplifygen3/backend-client-js";

export function browserBackend() {
  const url = process.env.AMPLIFY_BACKEND_URL?.trim();
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim();
  if (!url || !key) {
    throw new Error("AMPLIFY_BACKEND_URL is not set. Start the app with aws amplifygen3 local run.");
  }
  return createClient(url, key, {
    auth: { sessionStore: "cookie" },
  });
}
