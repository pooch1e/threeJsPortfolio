# Code quality report

Review of the React app, the Three.js scenes, the Worker API and the tooling, on branch `chore/guardrails`. The deprecated Go server in `server/` was not reviewed.

## Status, 23 December 2026

| Findings | Pull request |
|---|---|
| C1, S3, D1 | #23 |
| S1, S5 (login timing) | #24 |
| S2 | #25 |
| S4 | #26 |
| C2, C3, A3, C10 (point cloud background) | #27 |
| L1, L4, L5, D2 (loaders) | #28 |
| C4, C5, C6, L1 (shader page) | #29 |
| A2 | #30 |
| L3 | #31 |
| C9, L2 | #32 |
| C8 | #33 |
| O3, O4 (package name) | #34 |
| O2 | #35 |
| C10 (sliced model), L6 (resize) | #36 |
| C10 (sign-up), A4 | #37 |
| R1, Z1, S5 (token lifetime written down) | #38 |

A1 was fixed in #22 and C7 in #19.

**Still open:**

- **O1:** protect `main` in the GitHub settings.
- **S5:** usernames that differ only in case (needs a check of production data first), the guest route, and the bcrypt CPU limit.
- **L6:** Lighting Basics loads its font from threejs.org.
- **D2:** the shader demos repeat their dispose code. Left for their TSL conversion.
- **Z1:** `PatternExperience` is kept as a scratch scene.

## Verdict

This is a well-structured codebase with weak edges. The core design is good: scenes share one base class, teardown is deliberate, the Worker is small and tested against a real runtime. Most problems sit where two parts meet: the API's error format and the client that reads it, asset loading and the scene that waits for it, an event emitter and the callers who assume it works like the DOM's. Those seams have few tests, which is why the bugs survived. Nothing here needs a rewrite. The biggest process gap is that a push to `main` deploys to production without lint or frontend tests having to pass.

### Do these five first

1. **Fix signup and login validation errors.** Users see `[object Object]`. A two-line change. ([C1](#c1))
2. **Rate limit login and signup.** Nothing slows password guessing today. ([S1](#s1))
3. **Catch failures at the edges of the app.** Add an error boundary and a `.catch` on scene loading, so one failure doesn't blank the site or spin forever. ([C2](#c2), [C3](#c3))
4. **Stop shipping what the page doesn't use.** Three scenes each load all 22.9 MB of assets, and the login page downloads the WebGPU renderer. ([L1](#l1), [L2](#l2))
5. **Handle assets that are ready before the renderer.** Do this before merging the TSL conversions: a converted scene can stay blank with no error. ([A1](#a1))

## How to read this

| Severity | Meaning |
|---|---|
| **High** | Users can hit it in production, it exposes the site, or it will break work now in progress |
| **Medium** | Wrong behaviour in a narrower case, or a cost that grows as the project does |
| **Low** | Small, cosmetic or tidy-up |

| Evidence | Meaning |
|---|---|
| **Proven** | I ran code that showed it |
| **Read** | The code shows it directly, but I did not run it |
| **Inferred** | It follows from the code plus an assumption, which is stated |

No WebGL was rendered in a browser for this review, so nothing here is a visual judgement.

## Keep these

- **`BaseExperience` hooks.** Subclasses override small hooks and never repeat the constructor or teardown (*template method*). The comments on [teardown order](../world/BaseExperience.js#L139) explain why, not what.
- **Actor factories** such as [`createFloor`](../world/animalWorld/actors/createFloor.js#L6). They receive only what they need and return `update` and `destroy`. That is *dependency injection* without a framework.
- **Pure helpers with tests**, such as [`tileFieldHelpers`](../world/tileFieldWorld/utils/tileFieldHelpers.js#L16). The maths is separate from the GPU, so it can be tested.
- **The Worker's shape.** Feature folders, queries that take `db`, one [`onError`](../worker/index.ts#L27), an [exact CORS origin](../worker/index.ts#L22), parameterised SQL, and tests that run in workerd with real migrations.
- **Server-side admin checks.** `requireAdmin` reads the role from the database on each request, so removing someone's admin rights takes effect at once.
- **Lazy scenes** in [`experienceConfig`](../src/config/experienceConfig.js#L6), reduced-motion support in [`TransitionOverlay`](../src/components/TransitionOverlay.jsx#L26), and ADRs that record why.

## Findings

### Correctness

<a id="c1"></a>
#### C1. Validation errors show as `[object Object]` — High, Proven

[auth.routes.ts:19](../worker/features/auth/auth.routes.ts#L19), [auth.routes.ts:27](../worker/features/auth/auth.routes.ts#L27), [api.js:32](../src/utils/api.js#L32)

Signup and login use `zValidator` directly. Its default response puts an object in `error`, and the client passes that to `new Error()`. I posted a five-character password and got a 400 whose message became `[object Object]`. The signup form has [no minimum length](../src/pages/SignUpPage.jsx#L82), so real users will reach this.

*Principle: single source of truth.* A helper that fixes this already exists in [validate.ts](../worker/lib/validate.ts#L11), and the user routes use it.

```ts
.post("/signup", validate("json", signUpSchema), async (c) => {
```

Add a test that `error` is a string. The existing tests check only the 400 status, which is why they missed it.

<a id="c2"></a>
#### C2. A failed scene download spins forever — High, Read

[ExperienceView.jsx:21](../src/pages/ExperienceView.jsx#L21)

`cfg.load()` has no `.catch`, so the loading overlay never goes away. This is likely right after a deploy: a tab opened earlier asks for a chunk that no longer exists, and the [SPA fallback](../wrangler.toml#L18) answers with `index.html` instead of a script.

*Principle: handle every outcome of an async call.*

```jsx
cfg.load()
  .then((cls) => active && setExpClass(() => cls))
  .catch((err) => active && setLoadError(err));
```

Show a message with a reload button.

<a id="c3"></a>
#### C3. One render error blanks the whole site — High, Inferred

[App.jsx:55](../src/App.jsx#L55), [TransitionExperience.js:12](../world/appShaders/transitions/TransitionExperience.js#L12)

There is no error boundary anywhere in `src/`, so any error thrown while rendering unmounts everything. Two ways to get there:

- **A stale tab after a deploy.** [Four pages use `lazy()`](../src/App.jsx#L18). If a page's old chunk is gone, the import fails and React rethrows that during render. This is the likelier one, and has the same cause as C2.
- **No WebGL.** `TransitionOverlay` creates a `WebGLRenderer` on every page, and Three.js throws when it can't get a context. Even the login page should then be blank. I confirmed the throw in the Three.js source.

I did not reproduce either in a browser.

*Principle: bulkheads.* Put one boundary around the routes and another around the overlay that renders nothing on failure. A decoration should never take down login.

<a id="c4"></a>
#### C4. Leaving Fireworks after a click breaks the scene switch — Medium, Proven

[Fireworks.js:196](../world/shaderTestWorld/Fireworks.js#L196)

`destroy()` removes children inside `scene.traverse()`. Three.js reads the child count before it loops, so removing one makes it step off the end and throw. With one firework on screen, switching to Waves threw, fell back to the basic shader and left the Waves mesh behind. With none, the switch worked. With two, leaving the page threw too, which skips the rest of `BaseExperience.destroy()`.

*Principle: don't change a collection while iterating it.* Keep fireworks in a `Group` and remove the group, or collect first:

```js
const live = this.scene.children.filter((child) => child instanceof Points);
live.forEach((points) => { this.scene.remove(points); points.geometry.dispose(); points.material.dispose(); });
```

Also, [line 26](../world/shaderTestWorld/Fireworks.js#L26) calls `Math.random(0, n)`. `Math.random` takes no arguments, so it always picks texture 0. Use `randomInt` from `utils/helpers.js`.

<a id="c5"></a>
#### C5. Switching shaders races and damages shared models — Medium, Proven

[World.js:41](../world/shaderTestWorld/World.js#L41)

- **Two quick switches leak one shader.** Both calls capture the same `oldShader`, so the loser is never destroyed.
- **Leaving during a download builds into a dead scene.** Nothing checks for teardown after the `await`.
- **Hologram to Halftone loses the model.** Both use the same Suzanne object. The new shader adds it, then the old one [removes and disposes it](../world/shaderTestWorld/Hologram.js#L102).
- **The Lee Perry environment is not cleaned up** (Read). [Lines 51 to 55](../world/shaderTestWorld/World.js#L51) drop the reference, but `Environment` has no `destroy`, so [its sun light](../world/shaderTestWorld/Environment.js#L26) stays. The same lines clear any background the new shader has just set.

*Principle: one owner per resource, and check that async work is still wanted.*

```js
const request = ++this.requestId;
const { default: ShaderClass } = await shaderPractices[key]();
if (this.destroyed || request !== this.requestId) return;
this.disposeShader(oldShader);
this.shader = new ShaderClass(this, canvas2D);
```

Shaders that use a shared model should add `model.scene.clone()` and dispose only the materials they create.

<a id="c6"></a>
#### C6. The GPGPU flow field starts with wrong data — Medium, Read

[GppuFlowField.js:57](../world/shaderTestWorld/GppuFlowField.js#L57), [GppuFlowField.js:81](../world/shaderTestWorld/GppuFlowField.js#L81)

`Math.random()` was added to the array **index**, not the value. Typed arrays ignore fractional indexes (I confirmed that part), so every particle starts at x = 0. `uBase` is also set from `this.baseParticleTexture`, which doesn't exist; it should be `this.gpgpu.baseParticleTexture`. [FlowerSimulation](../world/flowerWorld/FlowerSimulation.js#L93) has the correct version of the same code.

*Principle: DRY.* The fix was made in one copy only.

<a id="c7"></a>
#### C7. The login success state never shows, and its timer can move the user later — Medium, Read. Being addressed.

[LoginPage.jsx:50](../src/pages/LoginPage.jsx#L50), [LoginPage.jsx:73](../src/pages/LoginPage.jsx#L73)

`setUserName` marks the user as logged in, so `PublicOnlyRoute` redirects at once. The 500 ms timer still fires and sends them to `/homepage`, even if they have already opened a scene. The two handlers are the same apart from the credentials, so each fix has to be made twice.

*Principle: one source of truth for navigation, and DRY.* Let the route guard redirect, delete the timers, and share one `login(credentials)` function.

<a id="c8"></a>
#### C8. Fast paging in admin can show the wrong page — Medium, Read

[AdminDashboardPage.jsx:33](../src/pages/admin/AdminDashboardPage.jsx#L33), [AdminUserDetailPage.jsx:46](../src/pages/admin/AdminUserDetailPage.jsx#L46)

If page 2 responds after page 3, page 2's users appear under page 3. On the detail page, the form could hold another user's details.

*Principle: ignore stale responses.* Use the `active` flag from [ExperienceView](../src/pages/ExperienceView.jsx#L19), or pass an `AbortSignal` through `apiClient`.

<a id="c9"></a>
#### C9. Every visitor gets the sine wave debug panel — Medium, Read

[experienceConfig.js:40](../src/config/experienceConfig.js#L40), [createSineWave.js:40](../world/sineWorld/actors/createSineWave.js#L40)

`inspector: true` is set for everyone. Removing it would crash the scene, because `createSineWave` always calls `inspector.createParameters`, and the default inspector has no such method. The panel is also never removed in `destroy`.

*Principle: debug tools are optional dependencies.* Guard the block with `if (debug.active)`, then set the inspector from the `?debug=true` flag.

<a id="c10"></a>
#### C10. Smaller bugs — Low, Read

- [SlicedModel.js:101](../world/shaderTestWorld/SlicedModel.js#L101) sets `depthPacking` to a material. It should be `customDepthMaterial`, so the slice's shadow is wrong. The depth material also needs the slice uniforms.
- [ExperienceView.jsx:45](../src/pages/ExperienceView.jsx#L45) reads `cfg.className`, but the config sets [`canvasClassName`](../src/config/experienceConfig.js#L26), so the point cloud background is never applied.
- [SignUpPage.jsx:27](../src/pages/SignUpPage.jsx#L27) has no pending state, so a double click submits twice and the second shows an error. (Page being addressed.)

### Architecture and coupling

<a id="a1"></a>
#### A1. A scene can wait forever for assets that have already loaded — High, Proven

[BaseExperience.js:64](../world/BaseExperience.js#L64), [animalWorld/World.js:16](../world/animalWorld/World.js#L16), [portalWorld/World.js:12](../world/portalWorld/World.js#L12), [tileFieldWorld/World.js:32](../world/tileFieldWorld/World.js#L32), [FlowerExperience.js:22](../world/flowerWorld/FlowerExperience.js#L22)

These worlds listen for `ready` without checking whether it has already fired. That is safe with WebGL, where the world is built in the same tick as the loader. Under `TslBaseExperience` the world is built after the renderer starts asynchronously. If the assets win, `ready` fires with nobody listening and the scene stays empty, with no error. Cached assets make that more likely, so it can pass on first load and fail on refresh.

No live scene is affected today. **The portal, tile and flower conversions will be.** I reproduced it through the real `BaseExperience` with a delayed renderer. [`RbiExperience`](../tslWorld/worldRbiTest/RbiExperience.js#L47) already has the right check.

*Principle: treat "loaded" as a state, not only an event.* Fix it once in `Resources`:

```js
whenReady(callback) {
  if (this.isReady) callback();
  else this.on('ready', callback);
}
```

<a id="a2"></a>
#### A2. `EventEmitter` looks like the DOM's but behaves differently — Medium, Proven

[EventEmitter.js:43](../world/utils/EventEmitter.js#L43), [EventEmitter.js:106](../world/utils/EventEmitter.js#L106), [EventEmitter.js:144](../world/utils/EventEmitter.js#L144)

- `off('move', handler)` ignores `handler` and removes **every** `move` listener. [ParticleAnimation.js:178](../world/shaderTestWorld/ParticleAnimation.js#L178) calls it that way.
- `trigger` always returns `null`, because the result starts as `null` and the code checks for `undefined`. [The docs](world/event-emitter.md#L9) say it returns the last value.
- Triggering an unknown event in a known namespace throws.

*Principle: least surprise.* Have `on` return an unsubscribe function, and make `off` honour a callback. Write tests first; every scene depends on this file.

<a id="a3"></a>
#### A3. A renderer that fails to start fails silently — Medium, Read

[BaseExperience.js:64](../world/BaseExperience.js#L64)

`renderer.ready.then(...)` has no `.catch`. If WebGPU setup fails, the user gets a blank canvas. *Principle: fail loudly.* Pass the error to an `onError` option so React can show a fallback.

<a id="a4"></a>
#### A4. Smaller design issues — Low, Read

- **`perspectiveCamera` can hold an orthographic camera** ([Camera.js:37](../world/objects/Camera.js#L37)). The header explains why the name stayed, which is honest, but the next reader still gets caught. Add a `camera.active` getter now and move scenes over as you touch them. The `camera.instance` fallbacks in [Mouse.js:69](../world/utils/Mouse.js#L69) are dead.
- **`useWorld` hides a dependency** ([useWorld.jsx:18](../src/hooks/useWorld.jsx#L18)). Ignoring `options` is right, since a new object each render would rebuild the scene. But a caller who changes an option gets no effect and no warning. Say so in the hook's header.
- **The username is copied to `localStorage`** ([user.js:37](../src/store/user.js#L37)). `/api/me` fetches it on every load, so the copy only adds stale personal data. Remove `persist`.
- **Scenes render before they update** ([BaseExperience.js:126](../world/BaseExperience.js#L126)), so each frame shows the previous frame's state.

### Duplication

<a id="d1"></a>
#### D1. Three versions of the password rules — Medium, Read

[auth.schemas.ts:11](../worker/features/auth/auth.schemas.ts#L11), [users.schemas.ts:22](../worker/features/users/users.schemas.ts#L22), [AdminUserDetailPage.jsx:181](../src/pages/admin/AdminUserDetailPage.jsx#L181)

Signup asks for eight characters. Admin reset also asks for mixed case, a digit and a symbol. The admin page repeats those rules by hand. *Principle: single source of truth.* Use one exported `passwordSchema` on the server. Prefer length over composition rules, and let the client show the server's message once C1 is fixed.

<a id="d2"></a>
#### D2. Repeated loader and dispose code — Low, Read

[Resources.js:40](../world/utils/Resources.js#L40) has four near-identical branches. A map from source type to loader removes them, and gives unknown types a place to fail; today an unknown type means `ready` never fires. The shader demos also repeat the same dispose block, for example [Hologram.js:101](../world/shaderTestWorld/Hologram.js#L101) and [Halftone.js:120](../world/shaderTestWorld/Halftone.js#L120).

```js
const load = this.loadersByType[source.type];
if (!load) throw new Error(`Unknown source type: ${source.type}`);
```

### Three.js loading, lifecycle and memory

<a id="l1"></a>
#### L1. Three scenes each load every asset — High, Read

[ModelExperience.js:12](../world/animalWorld/ModelExperience.js#L12), [PortalExperience.js:12](../world/portalWorld/PortalExperience.js#L12), [ShaderExperience.js:15](../world/shaderTestWorld/ShaderExperience.js#L15)

Each passes the full `sources` list: 35 entries, 22.9 MB on disk. The animal scene uses about 5.4 MB of that and the portal about 0.9 MB. The scene appears only once all of it has arrived. (Portal is being addressed.)

*Principle: ask for what you need.* `FlowerExperience` already [filters the list](../world/flowerWorld/FlowerExperience.js#L14). A `pickSources('foxModel', 'ratModel')` helper that throws on an unknown name would make that the easy path. For the shader page, load each demo's assets when it is selected.

<a id="l2"></a>
#### L2. The login page downloads the WebGPU renderer — High, Proven. Overlaps the splash work.

[App.jsx:16](../src/App.jsx#L16), [HiddenShaderTestPage.jsx:2](../src/pages/HiddenShaderTestPage.jsx#L2)

`HiddenShaderTestPage` is imported directly, unlike the other pages, so `three/webgpu` lands in the entry chunk: 1,188 kB, or 331 kB gzipped. I checked the built file, and it is the only chunk that contains `WebGPURenderer`. The page at `/tests` is also public.

```jsx
const HiddenShaderTestPage = lazy(() => import("./pages/HiddenShaderTestPage"));
```

Better, register the route only when `import.meta.env.DEV` is true. The new lint rule stops this happening again elsewhere.

<a id="l3"></a>
#### L3. The transition overlay draws every frame, always — Medium, Read

[TransitionExperience.js:32](../world/appShaders/transitions/TransitionExperience.js#L32)

A full-screen canvas renders continuously on top of every page, including when nothing is moving. That costs battery and GPU time for a 0.45-second effect. *Principle: do no work when idle.* Start the loop when a transition begins and stop it when it ends, drawing one last clear frame.

Its [resize listener](../world/appShaders/transitions/TransitionExperience.js#L31) is anonymous, so it can't be removed. The overlay lives as long as the app, so today that only leaks in development remounts. Store the handler and remove it in `destroy`.

<a id="l4"></a>
#### L4. One missing texture can still break a scene — Medium, Read

[Resources.js:51](../world/utils/Resources.js#L51), [createFloor.js:10](../world/animalWorld/actors/createFloor.js#L10)

A failed asset does **not** hang loading: it is stored as `null` and `ready` still fires. But actors use the value without checking, so `createFloor` throws and everything built after it is missing. An empty source list also never becomes ready, because the check only runs when something loads (Proven).

*Principle: decide where failure is handled.* Have `Resources` record failures and let each scene choose between a fallback and an error message.

<a id="l5"></a>
#### L5. Textures in shader uniforms are not freed — Medium, Proven

[disposeScene.js:20](../world/utils/disposeScene.js#L20)

`disposeScene` checks the material's own properties. Shader materials keep textures in `uniforms`, one level deeper, so they stay in GPU memory unless the scene frees them itself. Sprites, backgrounds and environments are skipped too.

*Principle: ownership.* Handle `material.uniforms` here, and give `Resources` a `destroy()` that frees what it loaded. Nothing disposes its [`DRACOLoader`](../world/utils/Resources.js#L35) either, which can keep up to four web workers per visit to a scene with Draco models.

<a id="l6"></a>
#### L6. Smaller scene issues — Low, Read

- [LightingBasics.js:47](../world/shaderTestWorld/LightingBasics.js#L47) fetches a font from threejs.org at runtime. Host it in `public/static/`.
- Shader demos set [`uResolution`](../world/shaderTestWorld/Halftone.js#L31) once and don't update it on resize.
- `Portal` has no `destroy` and relies on `disposeScene`. (Being addressed.)

### API and security

<a id="s1"></a>
#### S1. No rate limit on login or signup — High, Proven

[auth.routes.ts:27](../worker/features/auth/auth.routes.ts#L27)

In the local test runtime, thirty wrong passwords in a row all returned 401, and nothing in the Worker's code limits requests. I can't see whether the Cloudflare dashboard has a rule. Each attempt also runs bcrypt, so guessing costs you CPU time as well.

*Principle: defence in depth.* The Workers rate limiting binding needs no new package:

```toml
[[ratelimits]]
name = "AUTH_LIMITER"
namespace_id = "1001"
simple = { limit = 10, period = 60 }
```

```ts
const ip = c.req.header("cf-connecting-ip") ?? "unknown";
const { success } = await c.env.AUTH_LIMITER.limit({ key: `login:${ip}:${username}` });
if (!success) throw new AppError("Too many attempts. Try again in a minute.", 429);
```

Don't key on username alone: anyone could lock every visitor out of the shared guest account. Cloudflare warns that many users can share an IP, and counts are per location and approximate. This slows guessing rather than stopping it.

<a id="s2"></a>
#### S2. An admin can remove the last admin — Medium, Read

[users.routes.ts:82](../worker/features/users/users.routes.ts#L82), [users.routes.ts:94](../worker/features/users/users.routes.ts#L94)

The API lets an admin delete or demote themselves, even when they are the only one. The detail page [disables the button](../src/pages/admin/AdminUserDetailPage.jsx#L223), but the dashboard table doesn't. Recovery needs a manual database command. *Principle: enforce rules on the server; the UI only explains them.* Return 409 if the target is the caller or the last admin.

<a id="s3"></a>
#### S3. Some errors are plain text — Medium, Proven

[index.ts:28](../worker/index.ts#L28)

Malformed JSON returns `Malformed JSON in request body` and unknown paths return `404 Not Found`, both as text. The project's rule is that errors are always `{ "error": "..." }`.

```ts
if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
// and
app.notFound((c) => c.json({ error: "Not found" }, 404));
```

<a id="s4"></a>
#### S4. The session cookie is open to more sites than it needs — Medium, Read

[utils.ts:8](../worker/features/auth/utils.ts#L8)

Production uses `SameSite=None`, which sends the cookie with requests from any site. `arczpng.com` and `api.arczpng.com` share a registrable domain, so they are the *same site* and `Lax` works. The [README](../README.md#L214) says cross-origin cookies need `None`; that is true of cross-**site** cookies only. No cross-site frontend is documented.

The damage is limited today, because the routes that change data need a JSON body or a method that triggers a CORS preflight. The exception is logout: a cross-site form post was accepted (Proven).

*Principle: least privilege.* Use `Lax`, and reject state-changing requests whose `Origin` isn't `FRONTEND_URL`. You need both: `Lax` alone doesn't stop forced logout, since that route clears the cookie without reading it. Two production cookie tests expect `None` and will need to change.

<a id="s5"></a>
#### S5. Smaller security points — Low

- **Login timing reveals usernames** (Read). An [unknown user](../worker/features/auth/auth.routes.ts#L30) skips bcrypt, so the reply is faster. Compare against a dummy hash. Signup reveals taken names anyway.
- **`amy` and `Amy` are different accounts** (Proven). That invites impersonation. Add `COLLATE NOCASE` to a unique index in a [new migration](../worker/migrations/0001_create_users.sql#L12), after checking for clashes.
- **Tokens outlive a password reset** by up to an hour (Read), because sessions are stateless. That is a fair trade at this size, but write it down.
- **bcrypt may exceed the free plan's 10 ms CPU limit** (Inferred). It runs in plain JavaScript [on each login](../worker/features/auth/auth.routes.ts#L34). Look for `exceededCpu` in the Worker's metrics.
- **The guest password is in the bundle** ([LoginPage.jsx:43](../src/pages/LoginPage.jsx#L43)). It is a public demo account, so this isn't a leak. A `POST /api/guest` route would still be cleaner, and would let you limit guests separately. Make sure that account is never an admin.

### Tests

<a id="t1"></a>
#### T1. The riskiest shared code has no tests — Medium, Read

The 159 frontend and 155 Worker tests are good, but none cover `EventEmitter`, `Resources`, `BaseExperience`, `useWorld`, `ExperienceView` or the login and signup pages. Most bugs in this report are in those files or where they meet. None of them needs a GPU: I reproduced A1, A2, C4 and C5 in jsdom with small fakes.

*Principle: test at the seams.* Start with `EventEmitter` and `Resources`. Then add one *contract test*: feed a real Worker error body to `apiClient` and check the message.

### Docs drift

<a id="r1"></a>
#### R1. Several docs describe an older project — Medium, Read

`CLAUDE.md` is fixed on this branch. These are not:

- [architecture.md:175](architecture.md#L175) documents p5.js, which has been removed, plus Three.js 0.180 and a `static/` folder.
- [scenes.md:3](world/scenes.md#L3) says eight scenes; there are nine, and several classes it names are gone.
- [experience-pattern.md:11](world/experience-pattern.md#L11) teaches the constructor from before `BaseExperience`, using a page that no longer exists.
- [resources.md:19](world/resources.md#L19) names `RGBELoader`; the code uses `HDRLoader`.
- [worker/PLAN.md:26](../worker/PLAN.md#L26) lists `lib/jwt.ts`, which doesn't exist.
- [README.md:184](../README.md#L184) says Three.js 0.180.

This costs more with agents, which follow stale docs confidently. *Principle: document what the code can't say.* Keep the reasons, link to files instead of listing them, and move finished plans to `docs/archive/`.

### Dead code

<a id="z1"></a>
#### Z1. Code that can be deleted — Low, Read

- `src/p5deprecated/` imports [`p5`](../src/p5deprecated/Setup.js#L1), which isn't installed, and files that don't exist. Git keeps the history.
- [scripts/dev.sh:13](../scripts/dev.sh#L13) runs `db:up`, a script that no longer exists, so it always fails.
- [validateSession.js:7](../src/utils/validateSession.js#L7) and [`setProgress`](../world/appShaders/transitions/TransitionExperience.js#L41) have no callers. `PatternExperience` is referenced only in a comment.
- The [`stats` calls](../world/BaseExperience.js#L124) in `BaseExperience`: nothing sets `stats`.
- `lensesTextures` and `cubeBaseTest2` in `sources.js` are never used, but are downloaded by every scene in L1.

### Tooling

<a id="o1"></a>
#### O1. A push to `main` deploys without CI — High, Read

[DEPLOYMENT.md:55](DEPLOYMENT.md#L55)

As documented, Cloudflare builds and deploys both Workers on each push to `main`. The API build runs its tests. The frontend build runs only `npm run build`, so a commit that fails lint or tests still goes live. The new CI workflow reports this but can't stop it. Branch protection can: see [step 1](#roadmap).

Until then, change the frontend's build command in the Cloudflare dashboard to `npm run lint && npm run test:run && npm run build`. A failing commit then won't deploy.

<a id="o2"></a>
#### O2. The Worker has no linter — Medium, Read

ESLint skips `worker/` because the TypeScript parser isn't installed. Type checking misses some mistakes, such as the unused imports in [auth.routes.ts:5](../worker/features/auth/auth.routes.ts#L5). Install `typescript-eslint` and turn on `no-floating-promises`.

<a id="o3"></a>
#### O3. The stop script kills unrelated programs — Medium, Read

[stop-all.sh:4](../scripts/stop-all.sh#L4), [start-all.sh:10](../scripts/start-all.sh#L10)

The start script kills every `wrangler dev` on the machine when it exits. In the stop script, `pkill -f "vite"` matches any process with "vite" in its command line, including `vitest` and servers in other worktrees. With several agents running, one can stop another's work. Kill only the process IDs the script started.

<a id="o4"></a>
#### O4. Smaller tooling points — Low, Read

- The package is [named `-latest`](../package.json#L2). Rename it and refresh the lockfile together.
- 80 files have no header. They are in the lint baseline, so the number can only fall.

### Checked and not a problem

- **Tracked files that `.gitignore` covers:** there are none.
- **Event namespaces:** `resize.tileField` and similar work correctly, including removal.
- **A failed asset hanging the loader:** it doesn't, as L4 explains.

## Guardrails added on this branch

| Guardrail | What it stops |
|---|---|
| Import boundaries | Scenes importing React or `src/`; the frontend importing `worker/`; shared code or `src/` statically importing WebGPU |
| File header rule | New files with no description. A lone `@type` tag doesn't count |
| Correctness rules | Loose equality, stray `console.log`, shadowed names, missing effect dependencies and similar |
| Size warnings | More than the two over-complex functions that exist now |
| `npm run check` | Finishing with a failing gate. Runs all five in parallel |
| CI workflow | The same checks on each pull request |

**How the ratchet works.** `eslint-suppressions.json` records the violations that existed when the rules arrived, by file and by rule. Old code passes, new violations fail. When you fix one, run `npm run lint:prune` so it can't come back. This lets you raise the standard without a huge clean-up PR.

**Limits.** The boundary rule sees direct static imports only, so check the build's chunk sizes too. Many editors' ESLint plugins may not read the suppressions file and could show baseline violations.

## Roadmap

Each step is one small PR. Earlier steps make later ones safer.

1. **Merge the guardrails and protect `main`.** Require the two CI jobs. (O1)
2. **Fix API errors.** `validate()` on auth routes, JSON for every error, and the contract test. (C1, S3)
3. **Add `whenReady`** with tests, and use it in every world. Do this before the TSL branches merge. (A1)
4. **Add error boundaries and the load error state.** (C2, C3, A3)
5. **Rate limit auth.** (S1)
6. **Move `/tests` out of the entry chunk.** Coordinate with the splash branch. (L2)
7. **Load only what each scene needs.** (L1)
8. **Protect the last admin, and tighten the cookie.** Two PRs. (S2, S4)
9. **Test, then fix, `EventEmitter`.** (A2)
10. **Give `Resources` a loader map, failure list and `destroy()`.** Extend `disposeScene`. (D2, L4, L5)
11. **Fix the shader page:** one PR for switching, one for each demo bug. (C4, C5, C6, C10)
12. **Make the transition overlay idle when idle.** (L3)
13. **Delete dead code, then refresh the docs.** (Z1, R1, O3)
14. **Lint the Worker.** (O2)

## A development process for one person and several agents

The aim is to make the safe path the easy one. Agents write code quickly, so your attention is the scarce part. Automate what a machine can check, and save yourself for design, visuals and risk.

### The loop

1. **Branch** from an up-to-date `main`, one concern each. Give each agent its own worktree, and say which files it must not touch.
2. **Open a draft PR early.** The template asks what changed, how it was checked and how to undo it.
3. **Let CI run.** Don't review until it is green.
4. **Review the diff yourself.** Read the tests first, since they show what the author thinks the code does. A second agent with no shared context is a useful extra reader, not a replacement.
5. **Squash and merge,** so each change is one commit you can revert.
6. **Check production,** using the list in [DEPLOYMENT.md](DEPLOYMENT.md#L104).

### Protect `main`

In GitHub, go to Settings → Rules → Rulesets and target `main`:

- Require a pull request, with **zero** approvals. You can't approve your own PR, so requiring one would lock you out.
- Require the `Frontend` and `Worker` checks, and require branches to be up to date.
- Block force pushes and deletion. Leave the bypass list empty.

Private repositories may need a paid GitHub plan for this. The check names appear in the list only after CI has run once.

### Definition of done

The working version is in [CLAUDE.md](../CLAUDE.md), so agents read it every session. In short: `npm run check` passes, behaviour changes have a test that fails without them, visual changes were looked at, and docs are still true.

Ask agents to say what they did **not** verify. That is often the most useful line in a report.

### Visual regression for WebGL

Tests here never draw a pixel. To catch a black canvas:

1. **Start with a smoke test.** Use Playwright to open each scene, and fail on any console error or a canvas that is all one colour. This catches most real breakage and rarely gives false alarms.
2. **Then compare screenshots,** for a few scenes. Rendering must be repeatable: add a test mode that fixes the clock, seeds the random numbers and sets the pixel ratio to 1. Allow a small pixel difference.
3. **Run it on one platform only.** CI has no GPU and uses software rendering, so its images won't match your Mac's. Create the baselines in CI, and expect WebGPU scenes to need their WebGL fallback.

### When to write an ADR

Write one when a choice is hard to reverse, when you rejected a reasonable alternative, or when someone will later ask "why on earth?". Three to write now: moving scenes to TSL, stateless sessions and their one-hour limit, and `SameSite` with the shared domain. Skip ADRs for choices the code makes obvious.

### Deploy and roll back

Merging to `main` deploys both Workers separately, in no guaranteed order. So **each side must work with the previous version of the other**. Add an API field before the frontend uses it; remove it a release after the frontend stops.

Migrations aren't automatic. Use *expand, then contract*: add the column, deploy the code that uses it, and drop the old one in a later PR.

Cloudflare's builds read `.nvmrc` from the project root, so the new file also sets the frontend's build version. It asks for Node 24, which is already their default.

To undo a bad release:

```bash
cd worker && npx wrangler rollback                          # API
npx wrangler@4 rollback --name threejs-portfolio-web        # frontend, from the repo root
```

Then revert the commit on `main`, or the next merge will ship the bug again. A rollback changes the code only, **not the database**. D1 Time Travel can restore the database to an earlier moment (7 days back on the free plan, 30 on paid), but it overwrites everything since:

```bash
cd worker && npx wrangler d1 time-travel restore threejs-portfolio --timestamp=<unix-seconds>
```

Practise a rollback once while nothing is wrong. You can also turn on preview builds for the **frontend** Worker's branches. Previews can't log in, because the API accepts only the production origin. Leave them off for the API until it has a separate preview database.

### Dependencies

- Turn on Dependabot or Renovate, monthly, for both lockfiles and for GitHub Actions. Group minor updates into one PR.
- Update `three` and `@types/three` together, on their own, and look at every scene. Three.js makes breaking changes in minor versions.
- Pin third-party GitHub Actions to a commit hash. The workflow uses only GitHub's own actions, by major version.
- Worth adding when you can install packages: `typescript-eslint` for the Worker, `eslint-plugin-jsx-a11y` for accessibility, `knip` for dead code, and `@playwright/test` for the smoke test.

## Claude Code hooks to paste in

`.claude/settings.json` is protected, so I couldn't add this. Instructions in `CLAUDE.md` are advice; a hook is run by Claude Code itself. I tested both scripts by piping in sample input, including edits in a worktree while the session root was the main checkout. I did not test them in a live session.

Subagents trigger `SubagentStop` rather than `Stop`, so both are listed. The docs don't say clearly whether `PostToolUse` runs for a subagent's own edits, so try that once.

`.claude/settings.json` (merge with what you have):

```json
{
  "permissions": {
    "allow": ["Bash(npm run check *)", "Bash(npm run lint)", "Bash(npm run test:run *)"],
    "ask": ["Bash(git push *)", "Bash(npx wrangler *)", "Bash(npm run db:migrate:remote *)"],
    "deny": ["Read(.env)", "Read(.env.*)", "Read(.dev.vars)"]
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/lint-edited.mjs\"", "timeout": 30 }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/stop-check.mjs\"", "timeout": 60 }
        ]
      }
    ],
    "SubagentStop": [
      {
        "hooks": [
          { "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/stop-check.mjs\"", "timeout": 60 }
        ]
      }
    ]
  }
}
```

`.claude/hooks/lint-edited.mjs`:

```js
/**
 * PostToolUse hook: lints the file Claude just edited and returns any errors
 * to Claude (exit 2 sends stderr back; the edit itself has already happened).
 * The root comes from the edited file, not CLAUDE_PROJECT_DIR, because an
 * agent in a worktree edits files outside the checkout the session started in.
 */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, relative } from 'node:path';

const file = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path ?? '';
if (!/\.(js|jsx|mjs)$/.test(file)) process.exit(0);

const git = spawnSync('git', ['-C', dirname(file), 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
if (git.status !== 0) process.exit(0);
const root = git.stdout.trim();

const lint = spawnSync(
  'npx',
  ['--no-install', 'eslint', '--quiet', '--no-warn-ignored', '--pass-on-unpruned-suppressions', relative(root, file)],
  { cwd: root, encoding: 'utf8' },
);

// Exit 1 means lint errors. Exit 2 also covers ignored files, which are not a problem
if (lint.status === 1) {
  console.error(lint.stdout || lint.stderr);
  process.exit(2);
}
```

`.claude/hooks/stop-check.mjs`:

```js
/**
 * Stop hook: blocks the first attempt to finish while lint fails. The
 * stop_hook_active guard lets the second attempt through, so Claude cannot
 * get stuck on a failure that it is unable to fix.
 */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const { stop_hook_active: alreadyContinuing, cwd } = JSON.parse(readFileSync(0, 'utf8'));
if (alreadyContinuing) process.exit(0);

const git = spawnSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' });
if (git.status !== 0) process.exit(0);

const lint = spawnSync('npm', ['run', '--silent', 'lint'], { cwd: git.stdout.trim(), encoding: 'utf8' });

if (lint.status !== 0) {
  console.error(`Lint fails. Fix it, or tell the user why you cannot.\n${lint.stdout}${lint.stderr}`);
  process.exit(2);
}
```

The stop hooks run lint only, because it fires every time Claude finishes a turn and the full check would slow down each reply. The deny rules cover Claude's file tools and are not a complete barrier: a script Claude runs can still open those files. `ask` rules match the start of a command, so `git -C . push` would get past them. Branch protection is the real safeguard.
