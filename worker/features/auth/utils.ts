/**
 * Session cookie flags, shared by login and logout because a browser only drops a
 * cookie when the clearing one matches. Lax is enough in production: arczpng.com and
 * api.arczpng.com are different origins but the same site.
 */
import type { Context } from "hono";
import type { Env } from "../../types";

export function sessionCookieFlags(c: Context<Env>) {
  return {
    path: "/",
    secure: c.env.APP_ENV === "production",
    sameSite: "Lax" as const,
  };
}
