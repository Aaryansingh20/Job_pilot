import { NextRequest, NextResponse } from "next/server";

function isMissingOrPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^(your[_-]|placeholder|replace[_-]?me|<.+>)/i.test(trimmed);
}

function resolveOrigin(request: NextRequest): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  const requestOrigin = request.nextUrl.origin;
  if (requestOrigin && requestOrigin !== "null") {
    return requestOrigin;
  }
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  return configured || "http://localhost:3000";
}

export async function GET(request: NextRequest) {
  const origin = resolveOrigin(request);
  const fromParam = request.nextUrl.searchParams.get("from");
  const from = fromParam === "/signup" ? "/signup" : "/login";

  const nextParam = request.nextUrl.searchParams.get("next");
  const nextPath =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/jobs";

  try {
    const clientId =
      process.env.GOOGLE_CLIENT_ID ||
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
      "";
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";

    if (
      isMissingOrPlaceholder(clientId) ||
      isMissingOrPlaceholder(clientSecret)
    ) {
      const errorUrl = new URL(from, origin);
      errorUrl.searchParams.set("google_error", "missing_env");
      return NextResponse.redirect(errorUrl, 302);
    }

    const state = crypto.randomUUID().replace(/-/g, "");
    const redirectUri = `${origin}/api/auth/google/callback`;

    const googleAuthUrl = new URL(
      "https://accounts.google.com/o/oauth2/v2/auth"
    );
    googleAuthUrl.searchParams.set("client_id", clientId.trim());
    googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
    googleAuthUrl.searchParams.set("response_type", "code");
    googleAuthUrl.searchParams.set("scope", "openid email profile");
    googleAuthUrl.searchParams.set("prompt", "select_account");
    googleAuthUrl.searchParams.set("state", state);

    const response = NextResponse.redirect(googleAuthUrl, 302);
    const isSecure = origin.startsWith("https://");

    response.cookies.set("jp_google_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
      secure: isSecure,
    });
    response.cookies.set(
      "jp_google_oauth_meta",
      JSON.stringify({ from, next: nextPath }),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 600,
        secure: isSecure,
      }
    );

    return response;
  } catch {
    const fallbackUrl = new URL(from, origin);
    fallbackUrl.searchParams.set("google_error", "oauth_failed");
    return NextResponse.redirect(fallbackUrl, 302);
  }
}
