/**
 * Rate limits for the public auth routes, answering 429 `{ error }` when exceeded.
 *
 *  - limitByIp: every login and signup from one address. Bounds bcrypt CPU time and
 *    guessing spread across many usernames.
 *  - limitByAccount: login attempts from one address on one username. The key includes
 *    the address so nobody can lock everyone else out of the shared guest account.
 *
 * Cloudflare counts per location and approximately, so this slows guessing down
 * rather than stopping it.
 */
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { AppError } from "../lib/errors";
import type { Env } from "../types";

const MAX_USERNAME_LENGTH = 20;

const clientIp = (c: Context<Env>) => c.req.header("cf-connecting-ip") ?? "unknown";

async function enforce(limiter: RateLimit, key: string) {
  const { success } = await limiter.limit({ key });
  if (!success) throw new AppError("Too many attempts. Try again in a minute.", 429);
}

export const limitByIp = createMiddleware<Env>(async (c, next) => {
  await enforce(c.env.AUTH_IP_LIMITER, clientIp(c));
  await next();
});

export const limitByAccount = createMiddleware<Env>(async (c, next) => {
  // A malformed body is left for the route's validator to report
  const body: unknown = await c.req.json().catch(() => null);
  const username = (body as { username?: unknown } | null)?.username;

  if (typeof username === "string") {
    await enforce(
      c.env.AUTH_ACCOUNT_LIMITER,
      `${clientIp(c)}:${username.slice(0, MAX_USERNAME_LENGTH)}`,
    );
  }
  await next();
});
