import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIES = [
  "__Host-amplifygen3.session_token",
  "__Secure-amplifygen3.session_token",
  "amplifygen3.session_token",
] as const;

export function proxy(request: NextRequest) {
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  if (hasSession) return NextResponse.next();

  const next = request.nextUrl.pathname.startsWith("/dashboard/rates") ? "rates" : "dashboard";
  const url = request.nextUrl.clone();
  url.pathname = "/sign-in";
  url.search = `?next=${next}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/dashboard", "/dashboard/:path*", "/b/:path*"],
};
