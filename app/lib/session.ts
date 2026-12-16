import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { cookies } from "next/headers";

export async function readSession() {
  const url = process.env.AMPLIFY_BACKEND_URL?.trim();
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;

  const auth = createServerAuth({
    baseUrl: `${url}/auth`,
    publishableKey: key,
    cookies: await cookies(),
  });
  let data: Awaited<ReturnType<typeof auth.getSession>>["data"];
  try {
    const result = await auth.getSession();
    if (result.error) return null;
    data = result.data;
  } catch {
    return null;
  }
  if (!data.session?.access_token || !data.session.user?.id) return null;

  return {
    userId: data.session.user.id,
    name: data.session.user.name?.trim() || null,
    email: data.session.user.email?.trim() || null,
    accessToken: data.session.access_token,
    client: createClient(url, key, {
      webTokenProvider: () => data.session!.access_token,
    }),
  };
}
