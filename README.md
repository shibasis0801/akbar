# Akbar · A Day in Sikri

[Play the chapter at akbar.shibasis.dev](https://akbar.shibasis.dev/)

An apprentice at the imperial workshop gets a blank sheet for the first time. There is room for one view of Fatehpur Sikri. Who goes in the foreground?

The chapter is a continuous first-person WebGL 2 world. It opens on a live view of the palace at sunset. The arrows cycle through five scenes. **Begin journey** takes the painter in by boat at dawn. **Explore on foot** and **Photo mode** use the view and time you selected. **Continue** opens your last save. **Replay lake arrival** keeps your work and returns to dawn.

The painter’s route is optional. In the market, lift the dyer’s indigo, decide who gets the shade, stamp a border and balance a silver rupee. In the workshop, grind colour and listen to a Sanskrit reader and a Persian scribe looking for a phrase. Across the pool, join a discussion about a picture. Play a short game of Pachisi against an opponent on the paving, call the terrace flock or look for Yusuf by ear. Return to an hour whenever you like. There is no countdown.

Walk up to a stall and speak to a trader. Nearby speakers turn their heads toward you and nod as they talk. The cloth over the lane moves in the wind, with its edges held by the frame.

![Anup Talao at sunset, captured in the running game](docs/anup-talao.jpg)

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Row, steer, pull harder, step ashore | W, A/D, R, E |
| Walk, run | WASD, Shift |
| Look | Click the world to capture the pointer, move the mouse or use the arrow keys |
| Jump, crouch | Space, C |
| Act, advance a line | E or left click while captured |
| Keep the pulse | R, or E by the singer when prompted. Four even taps change his phrase |
| Follow or hide the painter’s route | N |
| Time a craft action, call the terrace flock | E at a bench, R on the terrace |
| Throw cowries, move one of your red counters | E, 1 or 2 |
| Sketch, reopen the page | F, B |
| Look closer | Hold right mouse and scroll |
| Enter or leave the flying camera | L. Move with WASD, rise with Space, descend with C and zoom with the wheel |
| Map, hour | M, T |
| Photograph, hide the HUD | P, H |
| Mute, frame times | V, G |
| Pause or back | Escape. Q also pauses |

Settings & controls offers raw mouse input on desktops. When unadjusted motion is unavailable the game tries normal capture, then drag controls. Keep screen awake is enabled by default on touch devices while playing and releases on pause. The singer judges taps by input timestamps even if the device has suspended its audio clock.

Phones and tablets play in landscape. If native fullscreen or rotation lock is unavailable, a landscape frame rotates the picture, controls, map and menus together. Turn your device sideways. Tap the flip icon on the title or **Flip landscape** in settings to swap sides when the system keeps the screen upright.

Drag on the left to walk, push beyond the ring to run and drag on the right to look. The eye gives a closer view while held. Spread two fingers on the view side to zoom and double tap to reset. Use the arrow buttons to jump or crouch. On the boat, steer on the left and tap the oar to pull harder. Motion look and tilt steering are available in Settings on devices that report orientation. The game remains playable with motion off.

A standard gamepad can move and look with the sticks. Use A to interact, B to jump or back out, X to sketch, Y for the map, right trigger to run and Start to pause.

The dyer, printer, money changer and colourist unlock indigo, a patterned border, silver rosettes and flecks of gold. In the book, move a figure directly on the page, choose its size, set the horizon and adjust the frame. Sign the page to see Zohra’s contribution and take it to the empty frame in the imperial workshop. Your finished page hangs there when you return. A signed miniature downloads as a 1320 × 1680 PNG. The last page, settings and progress stay in this browser. Download a page before starting another.

## Running locally

Use a modern Node.js release such as Node 24, npm and hardware-accelerated Chrome. All runtime assets are in this checkout.

```sh
npm ci
npm run build
npm start
```

Open [localhost on port 4182](http://127.0.0.1:4182/). The server serves the last build. Rebuild after changing source. It binds only to the loopback address. The deployment uses the generated static files in `dist/`.

### Optional C++23 acceleration

The browser bundle embeds `src/stone.wasm` (1,977 bytes). A C++23 SIMD pass rejects runs of 192 triangles outside each camera frustum, preserving original index order and vertex attributes. When four consecutive spans are all visible, the pass emits a single range. The main view, shadow cameras and water reflections each select their own draw list. A repeat view can reuse the last list when the combined projection, view and model matrix is identical. Static props retain their instance transforms on the GPU and upload only the range that changed. The adapter uses the indexed multi-draw contract in Three.js r180, with one identity transform and one lookup texture for the whole city. On other revisions, without SIMD, or without WebGL multi-draw, the full meshes are used. Rerun the pixel checks before enabling a new renderer revision.

A short-lived worker reconstructs six character files and transfers their shared buffer while the engine loads. A failed worker reuses the downloaded archive on the main thread. Invalid data can still fall back to the original uncompressed pack. On desktop ASTC hardware with enough memory, one texture request overlaps the preceding upload cooldown.

Ordinary builds require only Node and npm. To rebuild the module, supply LLVM with wasm32 and wasm-ld in `WASM_LLVM_BIN` or use Emscripten's `em-config` on PATH. Run `npm run native` to regenerate the file or `npm run native -- --check` to compare compiler output against the checked-in module. Clang 24 generated identical bytes in C++23 and C++26 modes.

## Checking a release

```sh
npm run build
npm run test:native
node tools/attention.mjs --scene
CUTS=1 PARITY=1 MODES=7680,3840 STOPS=11,4,0 npm run throughput
NO_CUTS=1 MODES=3840 STOPS=4 npm run throughput
npm test
LOW=1 npm test
npm run activities
npm run handheld
PHONE=1 MBPS=12 IMMEDIATE=1 WARM=1 npm run startup
FALLBACK=1 npm run startup
npm run benchmark
npm run throughput
BASE=https://akbar.shibasis.dev QUICK=1 COMPACT=1 npm test
```

The checks use Playwright with an installed Chrome. They open a temporary port for local checks, exercise the game through the UI, verify exports and reload persistence, then repeat the core flow with touch emulation. `LOW=1` chooses the waterside cart route. `QUICK=1` skips the graphics sweep and 8K photo check. The activities check exercises the entrance, crafts, route guidance, board, flight and signed work on display. It simulates 350 board games and checks 100 paths against the static collision geometry. The benchmark pans on the approaching boat, at the pool and down the cloth lane. It captures all eleven map locations and two full-size JPEGs under `work/`. The inspection interface is enabled only on 127.0.0.1.

The startup test records navigation to enabled controls, the live title and the first two animation frames after the HUD appears. `IMMEDIATE=1` taps as soon as the controls work. `PHONE=1` includes the landscape frame. `WARM=1` repeats the visit in the same browser context. `MBPS=12` limits downloads to 12 Mbps with 60 ms latency. `ROUTES=akbar,konark` uses both public games. Local builds serve uncompressed JavaScript and revalidate files, so use the public route for network comparisons. `FALLBACK=1` simulates truncated downloads of both opening archives. Timings and request data go to `work/`.

To refresh the landscape loading frame after a camera change, run `npm run build && npm run poster && npm run build`. The loading frame is a WebGL capture. The title renders live at up to 4K before switching to the selected playing resolution.

### Graphics and audio

**Maximum · 8K fixed** is the default from the title through gameplay. It requests 7,680 pixels on the long edge within a 33,177,600-pixel budget. The viewport shape, GPU limits and available memory determine the final drawing buffer. Photos request 7680 × 4320 independently. **120 FPS · Adaptive** varies the resolution according to the workload and keeps the high-detail assets. Auto adjusts a smaller buffer to save power. Data Saver skips the high-resolution asset stream and keeps the selected resolution. Maximum extends fine character detail, redraws the pool reflections each frame and uses a larger sun shadow map where supported. On lower resolution panels it filters the 8K image for the display. Saved photographs skip that display filter.

The title controls load independently of the renderer. The game downloads the engine, a single pack of smaller textures and a lossless character archive in parallel. Each build checks the character data against the six source files. The first live view starts the original texture and market prop downloads. Entering play starts the recordings and queues the full texture set. Opening the sketchbook loads its illustrations on demand. Files with versioned names can be reused on return visits.

The full set includes up to 8192 × 8192 colour and normal maps for sandstone paving, walls and dressed stone, 4K cloth and timber and higher-resolution paintings. On ASTC hardware the fifteen compressed textures with precomputed mipmaps occupy 194 MiB of GPU storage and transfer about 175 MB. The matching WebP downloads total 73 MB and would occupy about 2.58 GiB as RGBA8 mip chains. These figures exclude the base game and supplementary maps. Handhelds without ASTC load the original image files in sequence, within the device texture size limit. Select **Compact textures** before starting to avoid either large set. A change made while playing applies on reload.

**The First Rain at Sikri** is an original 108-second instrumental. Harp, bowed strings, flute and percussion share a start time and loop boundary, with the mix changing around the city. Adjust Music separately from the master volume.

The handheld check emulates a browser without fullscreen, including two landscape directions, a small phone, simultaneous walking and looking, pinch zoom, synthetic motion input, the market decision, a board move and synchronized score playback. The throughput check disables the Chrome frame limiter and GPU vsync. It logs the actual resolution, mean FPS, frame intervals, the percentage of intervals over 33.3 ms, and draw calls and triangles across the full frame including shadows and reflections. Set `MODES` to comma-separated presets and `STOPS` to map indices to isolate one case.

### Measured performance

#### Apple M1 Pro, 17 December 2026

These uncapped Chrome runs compare the `4e673d6` source build and `start-6SIIU7HT.js` on ANGLE Metal, full GPU textures, a 1600 × 900 CSS viewport, and a four-second sweep per stop after one second of warm-up. Buffer sizes stayed fixed. Counts include the main camera, shadows and reflections.

| Drawing buffer | Route | Baseline FPS | Release FPS | Triangles per frame before → after | Release p99 |
| --- | --- | ---: | ---: | ---: | ---: |
| 7680 × 4320 | Palace | 65.7 | 68.5 | 996,967 → 538,330 | 48.9 ms |
| 7680 × 4320 | Anup Talao | 52.7 | 61.7 | 2,844,716 → 2,092,795 | 39.8 ms |
| 7680 × 4320 | Market walk | 47.7 | 47.6 | 2,662,957 → 2,125,642 | 62.5 ms |
| 3840 × 2160 | Palace | 189.5 | 203.8 | 799,329 → 396,584 | 13.1 ms |
| 3840 × 2160 | Anup Talao | 144.2 | 152.0 | 2,626,222 → 1,897,829 | 15.1 ms |
| 3840 × 2160 | Market walk | 123.4 | 128.9 | 2,197,075 → 1,668,052 | 16.8 ms |

The palace and pool showed the clearest 8K gains. Market throughput at 8K stayed essentially flat. All three 4K averages exceeded 120 FPS, but their 99th-percentile intervals exceeded 8.33 ms. These are short rendering tests on a locked worker. Physical display timing still needs separate measurement.

`PARITY=1` re-renders each frozen shot with the full and filtered architecture buffers, including shadows. The palace, pool, market and columned hall matched byte for byte at 1920 × 1080. Repeat renders of both the full and clipped scene check that each image stays stationary. The gold motifs on the coats use the UV gradient measured before the cloth shader branches, so the half-repeat offset between rows cannot make the embroidery shimmer on a stationary camera. The comparison runs after timing because reading pixels synchronizes the graphics pipeline.

#### Apple M1 Pro, 15 December 2026

We compared the previous release (`93858bd`) and the optimized build in headless Chrome with ANGLE Metal. We ran the benchmarks separately from Konark on the same machine to avoid competing for GPU time. The runs used a 1600 × 900 CSS viewport, full textures and the same camera paths. The renderer reported 7680 × 4320 and 3840 × 2160 drawing buffers throughout the fixed-resolution runs.

The camera pans at the palace and pool and walks through the market. Each sample covers four seconds after one second of warm-up at fixed resolution or six seconds in Adaptive. Run these commands after building to repeat the measurements.

```sh
MODES=7680,3840 STOPS=11,4,0 npm run throughput
MODES=speed STOPS=11,4,0 npm run throughput
```

| Preset | Location | Mean FPS before → after | Gain | 95th percentile frame time before → after |
| --- | --- | ---: | ---: | ---: |
| 8K | Jodha Bai’s Palace | 47.9 → 68.1 | 42% | 42.2 → 33.1 ms |
| 8K | Anup Talao | 47.3 → 61.1 | 29% | 44.1 → 34.8 ms |
| 8K | Cloth market | 32.7 → 48.1 | 47% | 74.3 → 41.9 ms |
| 4K | Jodha Bai’s Palace | 134.0 → 191.6 | 43% | 15.1 → 10.3 ms |
| 4K | Anup Talao | 105.0 → 143.1 | 36% | 20.3 → 13.6 ms |
| 4K | Cloth market | 84.7 → 122.6 | 45% | 31.5 → 16.1 ms |

Adaptive changes the drawing buffer to target 120 FPS. These are the optimized build’s results.

| Location | Buffer width in pixels | Mean FPS | 95th percentile frame time |
| --- | ---: | ---: | ---: |
| Jodha Bai’s Palace | 3840 | 189.7 | 10.6 ms |
| Anup Talao | 3584–3968 | 146.0 | 12.5 ms |
| Cloth market | 3328–3584 | 138.5 | 14.4 ms |

These short uncapped measurements vary with load. The slowest frames still exceed the 8.33 ms budget for 120 FPS. Actual presentation also depends on the browser and display.

During the separate evening playthrough with Chrome’s frame limiter enabled, the in-game counter showed 50 FPS at 7285 × 4553 on the 8K preset, 60 at 3840 × 2400 on 4K and 60 at 2944 × 1840 on Adaptive. This test used a 16∶10 viewport. Photo export produced a 7680 × 4320 image.

The sun uses hardware depth comparisons to filter the original shadow footprint. Reflections skip water outside the view and restrict the mirror camera to the area sampled by the ripples. Shadows and reflections use lighter character meshes. The main camera retains the existing character detail, population and draw distances. The GPU animates the awnings and their shadows from the same clock.

#### Earlier build on Apple M4 Pro

Headless Chrome with ANGLE Metal on an Apple M4 Pro, 15 December 2026. Each test uses the high-detail textures and a 1600 × 900 CSS viewport. The camera pans at the pool and moves through the cloth market. The uncapped test records four seconds of animation frame intervals after a one-second warm-up for fixed resolution or six seconds for adaptive resolution.

| Graphics | Location | Drawing buffer width | Mean FPS on retest | Median frame interval | 95th percentile |
| --- | --- | ---: | ---: | ---: | ---: |
| 8K | Pool | 7680 | 55.6 | 16.8 ms | 35.9 ms |
| 8K | Market | 7680 | 39.6 | 22.5 ms | 60.7 ms |
| 4K | Pool | 3840 | 122.9 | 7.1 ms | 16.3 ms |
| 4K | Market | 3840 | 107.0 | 8.2 ms | 26.7 ms |
| Adaptive | Pool | 2944–3840 | 151.1 | 4.6 ms | 13.0 ms |
| Adaptive | Market | 3072 | 133.9 | 6.8 ms | 15.8 ms |

Short runs varied with system load. An earlier run of the same routes reached 89.9 and 69.3 FPS at 8K. A separate graphics job ran throughout one release check and overlapped the end of the retest. In the fully shared run, adaptive averaged 103.3 FPS at the pool and 115.1 at the market. Some frames took longer than the 8.33 ms budget in every run. 120 FPS is a target. The actual display rate depends on the device and browser. Mobile checks used Chrome touch emulation. No physical phone or external monitor was benchmarked.

## Release

`npm run deploy` rebuilds and publishes the static assets to the Cloudflare Worker `akbar-sikri` on its custom domain. Authenticate Wrangler for the zone owner. If there are multiple accounts, set `CLOUDFLARE_ACCOUNT_ID` in the shell. Credentials, generated builds, intermediate reference material and test output stay outside the repository.

## Reconstruction and credits

This is an interpretation of a composite day in the early 1580s. The lake, roads and distances are compressed. The chamber used for a fictional debate does not establish the location of the Ibadat Khana. The upper terrace is reached through a transition. Conversations are subtitled fiction. The original score, synthesized wordless singing and field recordings are mixed in Web Audio.

The [Pachisi court](https://next.archnet.org/sites/6438) inspired an invented 36-space race with two counters per side. The flying display draws on [Abu’l Fazl’s account of pigeon keeping](https://persian.packhum.org/text/000702051/6). The games, flight patterns, workstations and trade routes are interpretations.

The opening and game share the same architecture, skeletal animation, physical materials, light and planar reflections. The map, some relief designs and miniature figures use generated artwork. The city has 319 character roles with 76 on walking routes, including carriers with animated loads. Time and location determine who is present. Repeated base models, costumes and motion clips are visible on close inspection. Some character, geometry and motion work was adapted from [Konark](https://github.com/shibasis0801/konark). The pause menu and title screen contain the full source list, licence links, museum object records and interpretation notes. See [the credits source](src/pages.js) and [the rendering code](src/engine.js).

The optional material preparation scripts `tools/assets.mjs` and `tools/props.mjs` use the separate study kit and original Poly Haven maps under `work/`. `tools/lod.mjs` regenerates the lightweight prop indices from the checked-in glTF files. `tools/relief.mjs` rebuilds the normal map for the carved bands. The newer scan preparation script is `tools/surfaces.mjs`. Use `tools/blocks.mjs` with Arm astcenc 5.7.1 to encode ASTC mip levels.

The character pipeline uses `python3 tools/portraits.py tools/cast-to-mpfb.csv` and `python3 tools/skin.py` to prepare facial shapes and skin detail. Rebuild the occlusion and reduced meshes with `node tools/wardrobe.mjs` after geometry changes. Use `node tools/inspection.mjs` for the fixed close-up cameras. The character models share a skeleton and twelve variations of faces and clothes. At the nearest level they contain 43,186 to 63,358 triangles each. The two distance meshes have about 9,850 and 1,800 triangles.

To regenerate the score, run `python3 tools/instruments.py` and `python3 tools/music.py` with NumPy and FFmpeg installed. The skin tool also uses Pillow. These offline preparation steps require the source files or network access, and can be skipped when building or playing.
