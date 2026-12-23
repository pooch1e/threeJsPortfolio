# Deployment: Cloudflare Workers (frontend + API) and D1

## Stack

| Layer | Service | Notes |
|---|---|---|
| Frontend | Cloudflare Workers static assets (repo root), `arczpng.com` | Workers Builds on push to `main`; config in root `wrangler.toml` |
| API | Cloudflare Workers (`worker/`), `api.arczpng.com` | Hono app, deployed by Workers Builds on push to `main` |
| Database | Cloudflare D1 | SQLite, bound to the Worker as `DB` |

This replaced an earlier Go + Google Cloud Run + Supabase setup, which was a
learning project and is no longer deployed. Why the move:
[ADR 0002](adr/0002-move-to-cloudflare.md).

---

## Domains

`arczpng.com` is registered with Cloudflare, so its DNS is already on Cloudflare.

| Host | Serves | Set up by |
|---|---|---|
| `arczpng.com` | React app (frontend Worker) | `routes` in root `wrangler.toml` (`custom_domain = true`) |
| `www.arczpng.com` | redirect to `arczpng.com` | attached to the frontend Worker, plus Cloudflare Rules → Redirect Rules → "Redirect from WWW to root" |
| `api.arczpng.com` | Worker API | `routes` in `worker/wrangler.toml` (`custom_domain = true`); Cloudflare creates the DNS record and certificate on deploy |

Both hosts share the registrable domain `arczpng.com`, so the `session` cookie is
first-party and Safari keeps it. They are still different origins, so the Worker
sends CORS headers for exactly `FRONTEND_URL` (`https://arczpng.com`), with credentials.
`www.arczpng.com` is not allowed by CORS, which is why it redirects to the apex.

---

## Deploy the Worker (Workers Builds, from Git)

Already done: D1 database created (`database_id` in `wrangler.toml`) and
`0001_create_users.sql` applied remotely.

1. Cloudflare dashboard (repo pushed to `main`) → Workers & Pages → Create → Import a repository:

   | Setting | Value |
   |---|---|
   | Project name | `threejs-portfolio-api` (must match `name` in `wrangler.toml`) |
   | Production branch | `main` |
   | Root directory | `worker` |
   | Build command | `npm test` |
   | Deploy command | `npx wrangler deploy` |

2. After the first build: Worker → Settings → Variables and Secrets → add
   `JWT_SECRET` as a **Secret** (`openssl rand -base64 32`). Login returns 500 until
   it is set. Plain variables (`APP_ENV`, `FRONTEND_URL`) come from `[vars]` in
   `wrangler.toml` and are overwritten on every deploy, so change them there.
3. Verify: `curl https://api.arczpng.com/health` returns `{"check":"ok"}`.

Every push to `main` then builds, tests and deploys. Builds does not run D1
migrations: for a schema change, `npm run db:migration:new -- <name>`, edit the
file in `migrations/`, run `npm run db:migrate:remote`, then push the code that
needs it.

---

## Deploy the frontend (Workers Builds, from Git)

The repo root holds a second Worker, `threejs-portfolio-web`, that serves `dist/`
(root `wrangler.toml`). Its script, `site-worker/index.js`, runs only when no file
matches: it loads `index.html` for deep links like `/admin/users/:id` and returns
a 404 for missing `/assets/*` and `/static/*` files. Why:
[seo-and-caching.md](seo-and-caching.md#missing-files-and-app-routes-site-worker).

Both config files must stay `wrangler.toml`. Wrangler prefers a
`wrangler.json`/`wrangler.jsonc` in any parent directory over a `wrangler.toml`
in the current one, so a JSON config at the root would make `worker/` deploy
the frontend.

1. Cloudflare dashboard → Workers & Pages → Create → Import a repository (same repo):

   | Setting | Value |
   |---|---|
   | Project name | `threejs-portfolio-web` (must match `name` in the root `wrangler.toml`) |
   | Production branch | `main` |
   | Root directory | `/` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler@4 deploy` |

   Builds installs the root `package.json` dependencies itself. Wrangler is not
   a root dependency, so the deploy command names a major version.
2. Add the Redirect Rule for `www` (see [Domains](#domains)).
3. Verify `https://arczpng.com` and a deep link such as `https://arczpng.com/homepage`.

Production builds call `https://api.arczpng.com` (`src/utils/api.js`). Set
`VITE_API_BASE_URL` as a build variable only to point somewhere else.

---

## Create an admin

D1 starts empty and signup always creates non-admin users. Sign up on the site,
then from `worker/`:

```bash
npx wrangler d1 execute DB --remote --command "UPDATE users SET is_admin = 1 WHERE username = '<you>'"
```

---

## Verification checklist

1. Worker deployed, `/health` is OK.
2. `https://arczpng.com` loads from the frontend Worker and `https://www.arczpng.com` redirects to it.
3. In a browser: sign up, log in, reload (session persists), open the admin
   dashboard with an admin account, log out.

---

## Learnings

- Cross-site cookies are the main deployment risk with a split frontend and
  API. Put both on one registrable domain.
- Workers Builds does not run D1 migrations; apply them before pushing the code
  that needs them.
- More on the move from Cloud Run: [ADR 0002](adr/0002-move-to-cloudflare.md).
