/**
 * requireSameOrigin — responds 403 `{ error }` to state-changing requests that a browser
 * sent from any site but FRONTEND_URL. CORS only hides the response; without this a form
 * on another site could still trigger the action, such as signing the visitor out.
 *
 * Browsers always send Origin on cross-site writes, so a request without one comes from
 * a tool such as curl, which holds no visitor's cookies.
 */
import { createMiddleware } from "hono/factory";
import { AppError } from "../lib/errors";
import type { Env } from "../types";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const requireSameOrigin = createMiddleware<Env>(async (c, next) => {
  const origin = c.req.header("Origin");

  if (!SAFE_METHODS.has(c.req.method) && origin && origin !== c.env.FRONTEND_URL) {
    throw new AppError("Forbidden", 403);
  }

  await next();
});
