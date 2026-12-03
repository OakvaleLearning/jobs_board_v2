import { NextResponse, type NextRequest } from "next/server";

/**
 * Forwards the requested path to server components as `x-pathname`, so an
 * auth guard can send a logged-out visitor to /login?next=<where they were
 * going> and bring them back after they sign in.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-pathname", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/worker/:path*", "/employer/:path*", "/admin/:path*", "/agent/:path*", "/account/:path*"],
};
