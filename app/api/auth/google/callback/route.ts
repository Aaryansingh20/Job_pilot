import { NextRequest, NextResponse } from "next/server";

type GoogleTokenResponse = {
  access_token?: string;
  error?: string;
};

type GoogleUserInfo = {
  sub?: string;
  name?: string;
  email?: string;
  picture?: string;
};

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

function clearOAuthStateCookies(response: NextResponse) {
  response.cookies.set("jp_google_oauth_state", "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set("jp_google_oauth_meta", "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function GET(request: NextRequest) {
  const origin = resolveOrigin(request);

  let fromPath: "/login" | "/signup" = "/login";
  let nextPath = "/jobs";
  const metaCookie = request.cookies.get("jp_google_oauth_meta")?.value;
  if (metaCookie) {
    try {
      const parsed = JSON.parse(metaCookie) as {
        from?: string;
        next?: string;
      };
      if (parsed.from === "/signup") {
        fromPath = "/signup";
      }
      if (
        typeof parsed.next === "string" &&
        parsed.next.startsWith("/") &&
        !parsed.next.startsWith("//")
      ) {
        nextPath = parsed.next;
      }
    } catch {
      // Ignore malformed metadata cookie and use safe defaults
    }
  }

  const redirectError = (
    errorCode: "missing_env" | "oauth_failed",
    targetPath = "/login"
  ) => {
    const errorUrl = new URL(targetPath, origin);
    errorUrl.searchParams.set("google_error", errorCode);
    const response = NextResponse.redirect(errorUrl, 302);
    clearOAuthStateCookies(response);
    return response;
  };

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
      return redirectError("missing_env", fromPath);
    }

    const searchParams = request.nextUrl.searchParams;
    const oauthError = searchParams.get("error");
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const storedState = request.cookies.get("jp_google_oauth_state")?.value;

    if (
      oauthError ||
      !code ||
      !state ||
      !storedState ||
      state !== storedState
    ) {
      return redirectError("oauth_failed", "/login");
    }

    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: clientId.trim(),
        client_secret: clientSecret.trim(),
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
    });

    if (!tokenResponse.ok) {
      return redirectError("oauth_failed", "/login");
    }

    const tokenData = (await tokenResponse.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return redirectError("oauth_failed", "/login");
    }

    const userInfoResponse = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        cache: "no-store",
      }
    );

    if (!userInfoResponse.ok) {
      return redirectError("oauth_failed", "/login");
    }

    const profile = (await userInfoResponse.json()) as GoogleUserInfo;
    if (!profile.sub || !profile.email) {
      return redirectError("oauth_failed", "/login");
    }

    const email = profile.email.trim().toLowerCase();
    const displayName =
      profile.name?.trim() || email.split("@")[0] || "Google User";

    const sessionPayload = {
      token: `demo-google-${crypto.randomUUID()}`,
      user: {
        id: `google-${profile.sub}`,
        name: displayName,
        email,
        created_at: new Date().toISOString(),
      },
    };

    const successUrl = new URL("/login", origin);
    successUrl.searchParams.set("google_success", "1");
    if (nextPath && nextPath !== "/jobs") {
      successUrl.searchParams.set("next", nextPath);
    }

    const response = NextResponse.redirect(successUrl, 302);
    const isSecure = origin.startsWith("https://");

    response.cookies.set("jp_google_session", JSON.stringify(sessionPayload), {
      path: "/",
      maxAge: 120,
      sameSite: "lax",
      httpOnly: false,
      secure: isSecure,
    });
    clearOAuthStateCookies(response);

    return response;
  } catch {
    return redirectError("oauth_failed", "/login");
  }
}
