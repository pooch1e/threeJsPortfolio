/**
 * Shared Hono environment types — Cloudflare bindings and per-request context
 * variables used by every route and middleware.
 *
 *  - Bindings: DB (D1), JWT_SECRET, APP_ENV, FRONTEND_URL (the one origin CORS allows)
 *    and the two auth rate limiters (see middleware/rateLimit.ts)
 *  - Variables: userId (set by requireAuth)
 */
type Env = {
  Bindings: {
    DB: D1Database;
    JWT_SECRET: string;
    APP_ENV?: string;
    FRONTEND_URL: string;
    AUTH_IP_LIMITER: RateLimit;
    AUTH_ACCOUNT_LIMITER: RateLimit;
  };

  Variables: { userId: string };
};

export { Env };
