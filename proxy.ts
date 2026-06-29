import { auth } from "@/lib/auth/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Protect citizen routes (except login and folio)
  const protectedCitizenPaths = ["/expediente", "/tramites", "/notificaciones"];
  const isProtectedCitizen = protectedCitizenPaths.some((p) =>
    pathname.startsWith(p)
  );

  if (isProtectedCitizen && !req.auth) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // Admin routes are protected in layout, but add a quick redirect
  if (pathname.startsWith("/admin") && !req.auth) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.json|sw.js|icons).*)",
  ],
};
