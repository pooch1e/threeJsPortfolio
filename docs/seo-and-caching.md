# SEO, caching and bundle size

What changed in the December 2026 pass, why, and what is left.

## The limit on everything else: content is behind a login

`/homepage` and `/experience/*` sit inside `ProtectedRoute`. A crawler has no
session, so every one of those URLs redirects it to the login form at `/`. The
metadata below makes that one page describe the site well, but search engines
still cannot see any work. Your options:

| Option | Search result | Cost |
|---|---|---|
| **Public homepage and experiences, login only for `/admin`** | Every scene can be indexed and shared by link | Move the routes out of `ProtectedRoute`; decide what login is still for |
| **Public prerendered landing page**, scenes stay gated | One good, indexable page that works without JavaScript | A page to design, plus a build step to prerender it |
| **Keep as is** | Only the login page can be indexed | None |

The guest login's credentials already ship in the JavaScript bundle, so the
login does not keep the scenes private today.

If scenes become public: add their URLs to `public/sitemap.xml`, and give each
route its own canonical URL. `index.html` is served for every path, so its
canonical (`/`) currently applies to every route. That is right only while `/`
is the one page worth indexing.

## Bundle

`App.jsx` imported the hidden `/tests` page directly, so every visitor
downloaded the WebGPU build of Three.js and its Inspector to see a login form.

What `index.html` loads up front (JS and CSS):

| | Raw | Gzip |
|---|---|---|
| Before | 2,010 kB | 554 kB |
| After | 293 kB | 94 kB |

What a route adds on top of that, gzip:

| Route | Before | After |
|---|---|---|
| `/homepage` | 3 kB | 201 kB |
| WebGL scenes | 6–12 kB | 240–247 kB |
| `pointCloud`, `sineWave` (WebGPU) | 6–8 kB | 455–457 kB |
| `/tests` | 0 kB | 430 kB |

The code moved to where it is used. In total, a WebGL scene went from about
560 kB to 340 kB, and a WebGPU scene stayed at about 550 kB.

- **Lazy imports.** `/tests`, `/signup` and `TransitionOverlay` load on demand.
  The overlay needs Three.js and GSAP but only animates between logged-in pages,
  so it mounts only when someone is logged in.
- **Vendor chunks** (`vite.config.js`). `three` and `three/webgpu` are separate
  builds that share `three.core`. Core has its own chunk, so WebGL scenes never
  fetch the WebGPU build. Vite's small dynamic-import helper is pinned to the
  React chunk: the entry needs it, and if it landed in a Three.js chunk the
  entry would preload that too.

To check this after a build, look at the `<script>` and `modulepreload` tags in
`dist/index.html`. Only `index-*` and `vendor-react-*` should be there.

## Head, titles, robots and sitemap

- `index.html` has a real title, description, canonical, Open Graph and Twitter
  tags, `theme-color`, and JSON-LD. The JSON-LD names the author as `pooch1e`,
  the only name the repo gives. Swap in your real name if you want to be found by it.
- There is no `og:image`, because the repo has nothing suitable. Shared links
  show text only.
- The two fonts at the top of the login page are preloaded. The browser would
  otherwise find them only after React renders. Vite rewrites the paths to the
  same hashed names the CSS uses, so they are not downloaded twice.
  They add 87 kB to the up-front load. `/` already used both, only later; scenes
  that don't use the title font fetch its 10 kB anyway.
- `src/hooks/useRouteTitle.js` sets the title per route.
- `robots.txt` and `sitemap.xml` are real files now. Both URLs used to return
  `index.html`.
- `/admin` and `/tests` send `X-Robots-Tag: noindex`. They are deliberately not
  disallowed in `robots.txt`: a crawler that may not fetch a page never sees
  its noindex.

## Caching (`public/_headers`)

| Path | Cache-Control | Why |
|---|---|---|
| HTML | `max-age=0, must-revalidate` (Cloudflare's default) | It names the current hashed files, so it must always be fresh |
| `/assets/*` | one year, `immutable` | Vite hashes the content into the name, so a change means a new URL |
| `/static/*` | one day, plus `stale-while-revalidate` for a week | Names are not hashed, so a replaced file keeps its URL |

Before this, every file used the default, so a return visit sent one request per
model and texture just to be told "not modified".

For `/static/*`, a visitor may see an old file for a day. For the week after
that, a supporting browser shows the old copy once while it fetches the new one.
If a replacement has to show at once, rename the file.

### Missing files and app routes (`site-worker/`)

`/homepage` is not a file, so something has to answer it with `index.html`.
Cloudflare's `single-page-application` setting does that for every unknown path,
including a missing `/assets/old-chunk.js`, and `_headers` then marks that HTML
as cacheable for a year. A browser that asked for an old chunk after a deploy
could keep HTML in place of JavaScript.

So that setting is off, and a small Worker script answers requests that match no file:

| Request | Answer |
|---|---|
| Missing `/assets/*` or `/static/*` | plain 404, `no-store` |
| Anything else | `index.html`, 200, `must-revalidate`; `noindex` on `/admin` and `/tests` |

Files that exist never reach the script, so they stay free. App routes such as
`/homepage` now count as Worker requests, one per full page load. `_headers`
does not apply to what the script returns, so it sets its own headers.

When several `_headers` rules match, Cloudflare merges them and joins repeated
headers with a comma. That is why `Cache-Control` must never go under `/*`.

`X-Content-Type-Options: nosniff` and a `Referrer-Policy` apply everywhere. There
is no Content Security Policy. One would be worthwhile, but it needs testing
against Draco's WASM and workers and the calls to `api.arczpng.com`.

## Asset audit

Nothing was deleted or recompressed.

**Scenes that download what they don't use.** These pass the whole `sources`
list to `Resources`, which fetches all 64 files (22.9 MB) before the scene starts:

| Scene | Uses | Downloads |
|---|---|---|
| Portal | 0.9 MB | 22.9 MB |
| `/tests` | 3.9 MB | 22.9 MB |
| Models (`animalPage`) | 5.4 MB | 22.9 MB |
| Shaders | 12.5 MB across all demos, far less for any one | 22.9 MB |

Flower and Tiles already filter the list. Portal needs the same one-line change:
`sources.filter((s) => ["portalModel", "portalMap"].includes(s.name))`.

No scene reads `floorColorTexture` (0.2 MB; only the disabled pattern test does),
`lensesTextures`, `cubeBaseTest` or `cubeBaseTest2`.

**Files nothing references** (they cost deploy size, not visitor bandwidth):

| File | Size | Recommendation |
|---|---|---|
| `textures/portal/baked.hdr` | 14.2 MB | Move out of `public/`; the scene uses `bakedRender.jpg` |
| `draco/draco_encoder.js`, `draco/gltf/draco_encoder.js` | 1.9 MB | Delete; encoders are for authoring |
| rest of `draco/gltf/` | 0.8 MB | Delete; the loader reads `draco/` |

`draco/draco_decoder.js` is only the fallback for browsers without WASM. The
build also emits Three.js's own hashed copies of the decoders. Removing
`setDecoderPath` from `Resources.js` should switch to those and make
`public/static/draco/` deletable, but this is untested.

**Large files in use**

- `Counterpoint.m4a` (5.8 MB, Points) and `Principle.m4a` (3.2 MB, Ryoji)
  download in full when the scene opens, even if sound never plays. Re-encode
  at a lower bitrate, or fetch on the first click.
- The rat's `_4k` textures are really 1024×1024 and total 0.9 MB, so they need no
  downsizing.
- `customUvChecker.png` (1.5 MB) is a debug texture that every full-list scene downloads.

## What's left, by impact

1. **Decide whether the work is public.** Nothing else moves search much.
2. **Filter `sources` in Portal, Models, Shaders and `/tests`.** Saves up to 22 MB per visit.
3. **Shrink or defer the audio.** 3–6 MB on two scenes.
4. **Add an `og:image`** (1200×630 screenshot of a scene) and switch
   `twitter:card` to `summary_large_image`.
5. **Add a "not found" page.** Unknown page URLs return the app with a 200 and
   render nothing. They need a catch-all route in `App.jsx`.
6. **Clear out unreferenced files.** About 17 MB off each deploy.
7. **Replace the favicon**, which is still the Vite logo, and add a tested CSP.

After deploying, confirm the headers with
`curl -I https://arczpng.com/static/textures/glow/glow.png`.
