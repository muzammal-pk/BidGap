"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const SESSION_COOKIES = [
  "__Host-amplifygen3.session_token",
  "__Secure-amplifygen3.session_token",
  "amplifygen3.session_token",
] as const;

export async function finishSignOut(): Promise<void> {
  const jar = await cookies();
  for (const name of SESSION_COOKIES) {
    jar.delete(name);
  }
  for (const cookie of jar.getAll()) {
    if (cookie.name.endsWith(".session") || /\.session\.\d+$/.test(cookie.name)) {
      jar.delete(cookie.name);
    }
  }
  redirect("/");
}
