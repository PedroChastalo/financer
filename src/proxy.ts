import { auth } from "@/lib/auth";
import { type NextRequest, NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });

  const isAuthPage =
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/signup");

  if (!session?.user && !isAuthPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (session?.user && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/accounts/:path*",
    "/transactions/:path*",
    "/budgets/:path*",
    "/goals/:path*",
    "/settings/:path*",
    "/import/:path*",
    "/open-finance/:path*",
    "/login",
    "/signup",
  ],
};
