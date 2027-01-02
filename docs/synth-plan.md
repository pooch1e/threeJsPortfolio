# Synth plan: one TSL canvas instead of nine scenes

Status: proposal. Nothing here is built. "Synth" is a working name.

## The idea

Today the portfolio is nine separate scenes. This plan replaces eight of them with one WebGPU/TSL canvas that builds visuals from a **chain**: a source, then effects, in order.

```js
ribbons({ columns: 60 }).kaleid(6).modulate(noise(4), 0.2).tint("#ff5070")
```

- **Visitors** build a chain by pressing buttons. Each press adds a step.
- **You** can type the same chain as text.
- **Ryoji, Portal, Flower and the rest** become presets: saved chains that anyone can load, change and share by URL.
- **The Shaders page** (the Bruno Simon demos) stays as it is.

The model comes from [Hydra](https://hydra.ojack.xyz/docs/docs/learning/video-synth-basics/modulate/), a live-coding video synth. What this adds is real 3D scenes as sources, and buttons for people who don't code.

## What a chain is

The chain is plain data. Buttons, text, presets and share links are four ways to read and write the same value, so they can't drift apart.

```
 buttons ─┐                                  ┌─ share URL
 text    ─┼──►  chain (plain data)  ──►──────┼─ debug panel
 presets ─┘            │                     └─ text view
                       ▼
                   compiler  ──►  TSL nodes  ──►  canvas
```

```js
{ v: 1, audio: "principle", steps: [
  { op: "ribbons",  args: { columns: 60 } },
  { op: "kaleid",   args: { sides: 6 } },
  { op: "modulate", args: { amount: 0.2 }, input: [{ op: "noise", args: { scale: 4 } }] },
] }
```

**The text is parsed, never run.** Share links carry chains written by strangers, so `eval` would let a link run code on the site. A small parser accepts only known operations, and clamps every number to its allowed range. The range matters as much as the parser: `points(1e9)` in a link would otherwise freeze the visitor's tab.

### Kinds of step

| Kind | Does | Examples |
|---|---|---|
| Source | Starts a chain | `ribbons` `noise` `barcode` `points` `flowers` `portal` `fireflies` |
| Shape | Moves the picture around | `kaleid` `repeat` `rotate` `zoom` `tilt` `pixelate` |
| Colour | Changes colour | `tint` `palette` `invert` `threshold` `posterize` |
| Mix | Combines with a second chain | `add` `multiply` `diff` `layer` `mask` `modulate` |
| Effect | Needs the finished picture, or the last frame | `bloom` `blur` `trails` `rgbShift` `ascii` `tiles` |

ASCII and Tiles stop being scenes and become **effects**. They can then apply to anything: the portal in ASCII, the flowers as tiles. I think this is the biggest gain from the change.

### Moving values

Any number can be replaced by something that moves. These run on the CPU once a frame and write a uniform, so they are cheap and easy to test.

```js
kaleid(lfo(0.1, 3, 9))            // slow sweep between 3 and 9
zoom(audio("low", 1, 1.4))        // follows the bass
ribbons({ sweep: count("beat") }) // steps on each beat
```

`AudioSource` already provides the overall level, frequency bands and beat triggers. With sound off, each audio value falls back to a slow LFO, so a preset never sits still.

## How it compiles

Each step is a function from a position on screen to a colour. Steps wrap each other, so a chain of shape, colour and mix steps becomes **one** fragment shader however long it is.

```js
const tint   = (signal, colour) => (uv) => signal(uv).mul(colour);
const rotate = (signal, angle)  => (uv) => signal(rotateUv(uv, angle));
```

Two things need a texture part-way through:

- **3D sources** have their own `Scene` and `Camera` and are drawn with `pass()`. Later steps sample the result.
- **Steps that read many pixels or the previous frame**, such as `bloom`, `trails` and `rgbShift`. The compiler draws everything before them to a texture first. Without this, a three-sample effect used three times would evaluate its source 27 times per pixel.

**Values are uniforms, structure is the shader.** Moving a slider writes a uniform. Adding, removing or reordering a step builds a new shader, so the old chain keeps playing while the new one compiles, then the two crossfade.

## What I tested

I ran a throwaway version outside the repo, on three 0.187 in headless Chromium, on WebGPU and on the WebGL fallback. The machine has no GPU, so read the times as a rough guide and not as what a visitor would see.

| Question | Result |
|---|---|
| Do chained steps compile to one shader? | Yes. One and four fragment steps both compiled 2 shader modules (one vertex, one fragment). |
| Can existing 3D code be a source? | Yes. `createPointCloud` and `createFireflies` worked without changes. |
| Do bloom and frame feedback work mid-chain? | Yes, on both backends. |
| Does a slider recompile anything? | No. 0 shaders compiled, and 1 to 5 ms for the frame. |
| What does switching to a new chain cost? | 23 to 133 ms on the first frame: a visible hitch. Adding a step is the same operation. |
| Does `compileAsync` remove the hitch? | **Only partly.** 4 to 8 shaders still compiled on the first real draw. |

The last row is the main technical risk, so phase 1 has to settle it.

Not tested: a real GPU, a phone, Safari, frame rate, or memory after many chain changes.

## Each scene as a preset

| Scene | Preset (sketch) | Work |
|---|---|---|
| Ryoji | `ribbons({ sweep: count("beat") }).tilt(...)` | **Rewrite.** Today it is WebGL, with one mesh per bar. As a fragment source it is one shader. The sweep and wipe timing helpers carry over. |
| Points | `points({ height: audio("bands") })` | Wrap the existing actor. |
| Sines | `sines()` | Wrap the existing actor. |
| Flower | `textGrid().layer(flowers())` | Wrap the existing actors. |
| Portal | `portal()`, with `fireflies()` also usable alone | Wrap, after [#41](https://github.com/pooch1e/threeJsPortfolio/pull/41), which replaces this scene's model and lighting. |
| Ascii | `spot(mouse()).ascii()` | Change the input from cursor distance to the brightness of the picture. |
| Tiles | `noise().tiles()` | The same change: its noise becomes any input. |
| Models | `model("fox")` | Wrap, and move from WebGL to WebGPU. Last, or leave it where it is. |
| Shaders | none | Unchanged. |

The dev-only Ryoji test in `tslWorld/worldRbiTest/` already has `barcode`, `crosshair` and a gridded globe in TSL. Those become sources almost for free.

**These looks will shift:**

- Portal, Flower and Tiles currently blend in display space (`directOutput`). A chain blends in linear space, so soft edges and glows will look different. Each 3D source applies its own tone mapping, which keeps flat white and red exact in Ryoji and Tiles.
- Separate 3D sources don't hide each other, because depth is lost between them. `portal().add(fireflies())` draws fireflies in front of the portal. That is why `portal()` keeps its own.

## Where the code goes

```
synth/                 No Three.js and no React, so both sides can import it
  catalogue.js         Every step: name, kind, arguments, ranges, defaults
  parse.js  print.js   Text to chain, and back
  modulators.js        lfo, audio, count, mouse
  presets/             One file per preset
tslWorld/synth/        The engine, loaded with a dynamic import()
  SynthExperience.js   Extends TslBaseExperience
  compileChain.js      Chain to TSL, and owner of everything it creates
  sources/  steps/     One file per step
src/pages/SynthPage.jsx, src/components/synth/
```

`catalogue.js` is what keeps this small. The buttons, sliders, parser limits and debug panel are all generated from it, so a new effect is one catalogue entry and one TSL function. `src/` can read it without loading WebGPU. `synth/` gets its own lint rule banning Three.js and React.

The existing actors already take `{ scene, camera, params }` and return `{ update, destroy }`, which is the shape a 3D source needs.

## The visitor's screen

```
┌────────────────────────────────────────────────┐
│ ←   Ryoji ▾                     ⤮  ↶   Share   │
│                                                │
│                   (canvas)                     │
│                                                │
│  [ribbons] → [kaleid 6] → [modulate noise] → + │  tap a step to edit it
│  sides ────●──────────  ∿ move with: bass ▾    │  drag to reorder
│                                                │
│  Source   Shape   Colour   Mix   Effect    </> │  </> shows the text
└────────────────────────────────────────────────┘
```

- A visitor lands on a preset that is already moving, never an empty canvas.
- ⤮ makes a random chain that follows simple rules, so it always looks like something.
- **Share** copies a link that holds the chain as readable text: `/synth?c=ribbons(60).kaleid(6)`.
- On a phone the step row and sliders are a bottom sheet, and the text view is hidden.
- The controls fade out when idle. Trails and strobing effects respect reduced motion.

## Build order

One branch per step. The old scenes stay live until their preset is accepted.

1. **Engine, dev-only.** Catalogue, parser, compiler, crossfade. Sources: `ribbons`, `noise`, `points`. Steps: `kaleid`, `tint`, `modulate`, `layer`, `bloom`, `trails`. Controls are a generated lil-gui panel.
   *Continue only if:* adding a step has no visible hitch on your laptop and your phone, and 50 chain changes leak no textures.
2. **Moving values.** `lfo`, `audio`, `count`, `mouse`, and the Ryoji preset complete with its beat.
3. **Visitor UI and share links**, on a public `/synth` route.
4. **Presets**, one branch each: Points, Sines, Flower, Portal, Ascii, Tiles, then Models if wanted.
5. **Switch over.** Redirect `/experience/<slug>` to `/synth/<slug>`, rework the home page around presets, delete the old Experience classes, and write an ADR.

Later, if wanted: a gallery of saved chains in D1, microphone input, MIDI, recording to video, several output buffers.

## Risks

| Risk | Plan |
|---|---|
| Hitch when a step is added | Old chain plays while the new one compiles. Settled in phase 1. |
| Long chains too slow on phones | Limits on steps and on 3D sources, and a lower render resolution when frames run long. |
| Leaked textures as chains change | `compileChain` owns everything it creates and has one `destroy()`, covered by a test. |
| The result looks generic | Presets come first and random chains follow rules. The distinctive part is your own sources, not `noise().kaleid()`. |
| Losing the character of a scene | Each preset is compared side by side with the old scene before that scene is removed. |
| Hydra's licence | `hydra-synth` is AGPL. We use the idea and write our own code. |

## Decisions for you

1. **Is `/synth` public?** Every scene sits behind login today, with a guest button. Share links need to open without one. I recommend public.
2. **Does Models join?** A fox on grass doesn't obviously belong in a VJ tool. I recommend leaving it until last and deciding then.
3. **What is it called?** The name ends up in the URL.
