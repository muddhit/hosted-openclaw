import { NextResponse } from "next/server";

export const AUTH_COOKIE_NAME = "openclaw_session";

const parseCookies = (cookieHeader: string | null): Record<string, string> => {
  if (!cookieHeader) return {};
  return cookieHeader.split(";").reduce<Record<string, string>>((acc, part) => {
    const [rawKey, ...rest] = part.trim().split("=");
    if (!rawKey) return acc;
    acc[rawKey] = decodeURIComponent(rest.join("="));
    return acc;
  }, {});
};

export const getAuthTokenFromRequest = (request: Request): string | null => {
  const cookies = parseCookies(request.headers.get("cookie"));
  return cookies[AUTH_COOKIE_NAME] ?? null;
};

export const attachAuthCookie = (response: NextResponse, token: string): NextResponse => {
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
};

export const clearAuthCookie = (response: NextResponse): NextResponse => {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
};
