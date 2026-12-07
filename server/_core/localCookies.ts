
import type { CookieOptions, Request } from "express";

export const LOCAL_SESSION_COOKIE = "playerboost_session";

export const LOCAL_COOKIE_MAX_AGE =
  1000 * 60 * 60 * 24 * 7;

export function getLocalCookieOptions(
  req: Request
): CookieOptions {
  return {
    httpOnly: true,
    secure: req.secure,
    sameSite: "lax",
    path: "/",
    maxAge: LOCAL_COOKIE_MAX_AGE,
  };
}

export function getLocalSessionToken(
  req: Request
): string | null {
  const cookieHeader = req.headers.cookie;

  if (!cookieHeader) {
    return null;
  }

  const cookie = cookieHeader
    .split(";")
    .map(part => part.trim())
    .find(part =>
      part.startsWith(`${LOCAL_SESSION_COOKIE}=`)
    );

  if (!cookie) {
    return null;
  }

  const token = cookie.slice(
    LOCAL_SESSION_COOKIE.length + 1
  );

  return /^[a-f0-9]{64}$/.test(token)
    ? token
    : null;
}
