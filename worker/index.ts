/**
 * Worker entry — Hono app served by Cloudflare Workers (wrangler dev / deploy).
 * Mounts global middleware and the feature route modules
 */
import { Env } from "./types";
import { Hono, type Context } from "hono";
import {publicAuthRoutes} from "./features/auth/auth.routes";
import {sessionRoutes} from "./features/auth/auth.session.routes";
import { meRoutes, adminRoutes } from "./features/users/users.routes";
import { requireAuth } from "./middleware/auth";
import { limitByAccount, limitByIp } from "./middleware/rateLimit";
import { requireSameOrigin } from "./middleware/origin";
import { HTTPException } from "hono/http-exception";
import { AppError } from "./lib/errors";
import {cors} from 'hono/cors'

const app = new Hono<Env>();

// The frontend (arczpng.com) and API (api.arczpng.com) are different origins, so the browser
// needs CORS. The origin must be exact rather than "*" because credentials are allowed.
app.use(
  "*",
  cors({
    origin: (origin, c: Context<Env>) => (origin === c.env.FRONTEND_URL ? origin : null),
    credentials: true,
  }),
  requireSameOrigin,
);

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  if (err instanceof AppError) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Internal server error" }, 500);
});

app.notFound((c) => c.json({ error: "Not found" }, 404));

// Unauthenticated
app.get("/health", async (c) => {
  try {
    await c.env.DB.prepare("SELECT 1").first();
    return c.json({ check: "ok" });
  } catch {
    return c.json({ check: "unhealthy" }, 503);
  }
});

const api = new Hono<Env>();

api.use("/signup", limitByIp);
api.use("/login", limitByIp, limitByAccount);

// Public: registered before requireAuth, so they respond without ever reaching it
api.route("/", publicAuthRoutes);
api.route("/", sessionRoutes);

// Protected: everything registered below this line requires a valid session
api.use("*", requireAuth);
api.route("/", meRoutes);
api.route("/admin", adminRoutes);

app.route("/api", api);

export default app;
