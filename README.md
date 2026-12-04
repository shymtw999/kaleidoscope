# KALEIDO STUDIO

**An Infinite World of Light, Reflection and Motion.**

![KALEIDO STUDIO](docs/studio.png)

A real-time generative kaleidoscope for the browser, built on WebGL2. The mirror reflections are computed per pixel: every screen pixel is reflected back through the mirror planes until it lands in the object chamber. It is not a rotated copy of an image. All parameters update the canvas live.

```bash
npm install
npm run dev        # http://127.0.0.1:5188  (repo browser: /repo.html)
npm run build      # production bundle in dist/ (~95 KB gzip)
npm run preview
```

Requirements: a WebGL2 browser (Chrome, Edge, Safari 15+, Firefox). Hardware acceleration should be on. If WebGL2 is not available, the app shows an explanation screen instead.

---

## Features

| Area | What you get |
|---|---|
| **Mirror engine** | Radial two-mirror kaleidoscope with N = 2–24 axes (presets 3/4/6/8/12, plus Custom), giving dihedral symmetry D<sub>N</sub>. Four prism tubes: 60° tri-prism (p3m1), square tube (p4m), 45° prism and 30° prism (p6m). These tile the plane infinitely by repeated reflection. |
| **Reflection optics** | Mirror reflectivity, per-bounce decay, blur that builds up per bounce (mip-mapped), 1–4 ghost layers (back-surface reflections of glass mirrors), and chromatic aberration. |
| **Radial falloff** | Adjustable radius, curve exponent and strength, edge absorption from the tube wall, and a live curve preview. The falloff is a smooth broad field, so there is no hard centre spot. |
| **Materials** | 23 shader materials in three groups. Transparent: clear/frosted/colored glass, acrylic, translucent acrylic, resin, jelly. Organic: silk, satin, thread, feather, crystal, gemstone, marble, stone. Special: liquid metal, oil slick, holographic film, glitter, iridescent, pearl, metallic, neon. Each one is a different surface profile and micro-pattern on top of one physical model, not a colour swap. |
| **Material params** | Transparency (body see-through), opacity (layer coverage), reflection, refraction, roughness, metallic, glossiness, emission, glitter density and size, iridescence, texture scale. |
| **Geometry** | 12 SDF shapes: circle, triangle, square, rectangle, diamond, hexagon, pentagon, star, polygon, spiral, organic, fragments. Use one shape alone or any combination. Controls: count, size, variance, rotation, spin, density, spacing, edge softness, seed. |
| **Color** | 11 themes plus 5 custom colour stops, gradient direction and mix, saturation, brightness, contrast, hue shift, colour cycling and random harmonic palettes. |
| **Backplate** | Black, deep blue, deep purple, starfield, gradient, abstract, liquid and light spots. |
| **Image source** | Upload a JPG, PNG or WebP. The image goes inside the object chamber, so the mirrors fold it. Controls: scale, rotation, pan, opacity, blur (mip-mapped), replace and remove. The GPU texture is freed when you replace or remove the image. |
| **Central light** | Pure white, warm, black, neutral gray or a custom colour. It is a diffuse back-light behind the chamber: it shines through transparent pieces and drives sub-surface glow. Controls: intensity, spread, softness, centre brightness, vignette, absorption. |
| **Physics** | Tube rotation with drag, release inertia and friction. The pile of loose pieces tumbles as a damped pendulum driven by gravity and wall friction. A source-space fluid simulation (advection, viscous diffusion, curl-noise forcing) responds to the pointer, and the mirrors reflect that fluid motion too. Also: liquid domain warping, waves, lens breathing, and per-material mass and flow response. |
| **Generator** | 8 art-directed random styles: Dreamy, Psychedelic, Crystal, Liquid, Organic, Futuristic, Minimal, Cosmic. Every result stays fully editable. |
| **Presets** | 14 built-in presets that load as normal, editable parameters. You can also save your own (localStorage). |
| **Export & share** | Off-screen PNG export up to 8K, limited by the GPU (screen, 2×, 2048², 4096², 4K UHD, 4800×6000 poster). JSON download, copy and import. Share links store every parameter in the URL hash. |

![Built-in presets](docs/presets.png)

### Interaction

| Input | Action |
|---|---|
| Drag | Twist the mirror tube. Release to fling it with inertia. |
| Move pointer | Stir the liquid and steer the key light (highlights, glitter, holo shift) |
| Wheel / pinch | Zoom (spring-smoothed) |
| Two-finger twist | Rotate |
| Shift-drag / right-drag | Pan the object chamber |
| Double-click | Recentre |
| `Space` | Pause / play (the scene freezes, but you can still turn the tube) |
| `R` | Random (current style) |
| `F` / `Esc` | Fullscreen / exit |
| `H` | Hide / show panels (zen mode) |
| `⌘/Ctrl S` | Save preset |
| `⌘/Ctrl Z` | Undo preset, random or reset changes |
| Double-click a slider label | Reset that parameter |

---

## Architecture

```
src/
  engine/
    KaleidoscopeRenderer.ts   GL context, frame loop, pass orchestration, adaptive resolution, export
    MirrorSystem.ts           mirror planes, prism cells, CPU fold (for pointer → chamber mapping)
    GeometryGenerator.ts      seeded piece population (Poisson-style spacing, density, colour layout)
    MaterialSystem.ts         23 material definitions: hidden shader traits + param defaults + mass/flow
    ColorSystem.ts            palettes, harmonic random palettes, colour utils
    LightingSystem.ts         back-light colour easing, pointer-steered key light
    PhysicsEngine.ts          tube inertia/friction, tumbling pile pendulum, zoom spring
    InteractionController.ts  pointer / wheel / multi-touch gestures
    TextureManager.ts         image decode (off-thread), down-scaling, mip upload, release
    PresetManager.ts          built-in presets, localStorage, share-hash & JSON (sanitised)
    RandomGenerator.ts        style recipes for art-directed randomness
    ExportManager.ts          off-screen still rendering → PNG, downloads, clipboard
    gl/GLUtils.ts             Program / RenderTarget / PingPong helpers
    shaders/*.glsl|frag       GPU passes (see below)
  state/store.ts              Zustand store (single source of truth for parameters)
  ui/                         React UI: Toolbar, LeftPanel, RightPanel, Controls, Modals, Stage
```

### Frame pipeline (all on the GPU)

1. **flow.frag**: a 160² velocity field in *source* space, with semi-Lagrangian advection, viscous diffusion, dissipation, curl-noise forcing and pointer splats.
2. **background.frag**: the backplate pattern, the central back-light (a multiplicative diffuser), and the uploaded image. Output goes to a mip-mapped half-float target.
3. **source.frag**: the loose pieces as SDFs with the full material model. This includes Beer–Lambert transmission, refraction with dispersion, Fresnel environment reflection, GGX-style and anisotropic specular, thin-film iridescence, glitter flakes, sub-surface glow and emission halos. *Mirror-aware culling* means only the fundamental wedge or cell that the mirrors can show gets shaded, which makes this pass about 10× cheaper.
4. **kaleido.frag**: per-pixel reflection folding (dihedral or prism wallpaper group), bounce-based attenuation and blur, ghost layers, chromatic aberration, glow, radial falloff and ACES tone mapping with grading.
5. **final.frag**: cross-fade between discrete states (mirror count, structure, material, shapes), vignette and dithered grain.

React never re-renders per frame. The renderer subscribes to the store and eases every continuous parameter, so changes blend in smoothly instead of jumping.

### Performance notes

* Measured on an Apple M4 (Chrome, ANGLE/Metal) at 1600×1000: about 6 ms of GPU time per frame.
* `Auto` quality lowers the render scale if the frame rate stays below 46 fps, and raises it again later. You can also pick High, Balanced or Performance yourself.
* Retina support: the device pixel ratio is capped at 2 (or 1.5 / 1, depending on the quality setting).
* Rendering stops while the tab is hidden. When paused, the app only renders if something actually changes.
* Piece capacity adapts to the device's fragment-uniform budget (64 pieces, or 32 on low-end devices).
* WebGL context loss is handled: the app shows a notice and rebuilds GPU resources automatically.

### Known limitations and roadmap

* Uploaded images are not included in share links or presets, because they stay on the device.
* GIF and MP4 capture are not implemented yet. `renderStill()` already renders deterministic off-screen frames, so a frame-sequence encoder (WebCodecs) can be added on top.
* The fluid simulation is a lightweight, visual-grade solver with no pressure projection. It favours smooth, symmetric motion over physical accuracy.
* Without `EXT_color_buffer_float`, the pipeline falls back to 8-bit targets. Highlights are then less rich, but everything still works.

### Debug hook

In dev builds, or with `?debug` in the URL, `window.__ks = { renderer, store }` is exposed. `__ks.renderer.benchmark(30)` reports milliseconds per pass.
