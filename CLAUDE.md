# Claude Code — threeJsPortfolio

Creative portfolio: React + Three.js frontend with a Hono REST API on Cloudflare Workers (D1). The earlier Go backend in `server/` is deprecated and kept for reference.

---

## Running locally

```bash
npm run dev                                   # frontend only (port 5173)
cd worker && npm install
npm run db:migrate && npm run db:seed         # local D1
npm run dev                                   # API (port 8787)
npm run check                                 # every gate CI runs: lint, tests, build, Worker typecheck and tests
npm run check -- lint test:run                # only the named gates
```

From the root, `npm run full-stack` starts the Worker API and Vite together (`scripts/start-all.sh`); `npm run api` starts just the Worker.

---

## Project layout

```
src/          React app (pages, hooks, components, store, utils)
world/        Three.js scenes (one folder per scene) plus shared objects/, utils/ and sources/
tslWorld/     WebGPU/TSL base classes and scenes (three/webgpu)
utils/        Pure helpers shared by scenes
worker/       Hono API on Cloudflare Workers + D1
site-worker/  Frontend Worker script: app routes and 404s for missing files
server/       DEPRECATED Go REST API (historical, learning project)
docs/         Architecture and deployment docs
public/static/  Models, textures, audio and the Draco decoder, served at /static/
eslint-rules/ Local lint rules
```

---

## Code comments

- No single-line comments explaining what a piece of code does. Well-named identifiers should make that self-evident.
- Every file gets a JSDoc-style header comment at the top summarizing what the file does:
  ```js
  /**
   * TileField — the grid itself. One mesh per rule, all six sharing a single
   * geometry, so a rule costs a draw call rather than a copy of the grid.
   */
  ```
- Inline comments are only acceptable to explain non-obvious *why* (a workaround, a hidden constraint, a subtle invariant) — never *what*.

---

## Frontend (React + Three.js)

- React 19, React Router 7, Vite 7, Tailwind CSS 3.4
- Three.js 0.187 (`three` and `three/webgpu` + TSL), GSAP, Zustand
- **No TypeScript** — pure JSX
- GLSL shaders imported via `vite-plugin-glsl`

**Architecture:** `src/main.jsx` → `App.jsx` (routes) → `ExperienceView` → `useWorld.jsx` hook → `Experience` class → `World` → objects/components

Full details: [docs/architecture.md](docs/architecture.md)

**Three.js pattern:** Every scene follows `Experience → World → Objects`, extending `world/BaseExperience.js` (WebGL) or `tslWorld/TslBaseExperience.js` (WebGPU). Core utilities (`Time`, `Sizes`, `Mouse`, `Debug`, `Resources`, `EventEmitter`) live in `world/utils/`.

**Adding a scene:**

1. Create `world/<name>World/` with an Experience that extends a base class and implements `createWorld()`.
2. Register it in `src/config/experienceConfig.js` with a dynamic `import()`, never a static one.
3. In `createResources()`, load only the assets the scene uses: `new Resources(pickSources("name", ...))`.
4. Build content that needs assets in `resources.on('ready', ...)`. It runs at once if they have already loaded.
5. Give everything you create an owner whose `destroy()` releases it: geometries, materials, textures in uniforms, render targets, debug folders and listeners. Namespace listeners (`resize.<name>`) and remove them by that name, or keep the function `on()` returns.
6. Put maths in pure helpers with tests. Check the visuals in a browser: enter, leave, re-enter and resize.

---

## Backend (Cloudflare Worker)

- Hono 4, TypeScript, Cloudflare D1 (SQLite) bound as `DB`, zod validation
- Stateless JWT (HS256, 1hr) in HttpOnly cookie named `session`; `bcryptjs` hashing
- Feature folders under `worker/features/` (`*.routes.ts`, `*.queries.ts`, `*.schemas.ts`); queries take `db` as an argument
- Errors always JSON `{"error": "..."}` via one `app.onError`
- Session cookie: `SameSite=Lax`, plus `Secure` when `APP_ENV=production`; writes from any origin but `FRONTEND_URL` get a 403
- CORS: exact `FRONTEND_URL` origin only (no wildcards — required for credentials)

Plan and layout: [worker/PLAN.md](worker/PLAN.md). Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

**Deprecated Go server (`server/`):** Go + Chi + Postgres on Cloud Run, built to learn Go and replaced by the Worker. Don't extend it. Why: [docs/adr/0002-move-to-cloudflare.md](docs/adr/0002-move-to-cloudflare.md).

---

## Environment

Secrets are never committed. Worker local config goes in `worker/.dev.vars` (gitignored):

```
JWT_SECRET=<any string, local only>
APP_ENV=development
FRONTEND_URL=http://localhost:5173
```

In production `JWT_SECRET` is a Cloudflare Worker Secret; `APP_ENV` and `FRONTEND_URL` come from `[vars]` in `worker/wrangler.toml`.

---

## Definition of done for agents

1. Work on a branch, one concern per branch. Never commit to `main`.
2. `npm run check` passes. Report the result of each gate, including any you could not run. The Worker tests need to open a local port, which a sandbox may block.
3. A behaviour change has a test that fails without it.
4. For anything visual, say whether you looked at it in a browser. Tests here do not render WebGL.
5. Docs that the change makes wrong are fixed in the same branch.

**Lint is a ratchet.** `eslint-suppressions.json` lists violations that predate the rules. Fix new violations rather than suppressing them or raising `--max-warnings`. After fixing an old one, run `npm run lint:prune`.

**Import boundaries (enforced by lint):** `world/`, `tslWorld/` and `utils/` never import `src/` or React. The frontend never imports `worker/`. `src/` and the shared parts of `world/` never statically import `three/webgpu`, `three/tsl` or `tslWorld/`.

---

## Key docs

| Doc | Contents |
|-----|----------|
| [docs/architecture.md](docs/architecture.md) | Three.js + React frontend architecture |
| [worker/PLAN.md](worker/PLAN.md) | Worker backend plan and build order |
| [docs/synth-plan.md](docs/synth-plan.md) | Proposal: one chain-based TSL synth in place of the separate scenes |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Cloudflare Workers + D1 deployment |
| [docs/adr/0002-move-to-cloudflare.md](docs/adr/0002-move-to-cloudflare.md) | Why Go/Cloud Run was replaced by Cloudflare |
| [docs/admin-frontend-epic.md](docs/admin-frontend-epic.md) | Admin frontend epic (API contract still valid) |
| [docs/code-quality-report.md](docs/code-quality-report.md) | Code review findings, roadmap and SDLC |
| Historical (Go, deprecated) | [docs/backend-architecture.md](docs/backend-architecture.md), [docs/phase2-backend.md](docs/phase2-backend.md), [docs/admin-plan.md](docs/admin-plan.md), [docs/admin-endpoints-review.md](docs/admin-endpoints-review.md) |
