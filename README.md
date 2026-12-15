# Akbar · A Day in Sikri

[Play the chapter at akbar.shibasis.dev](https://akbar.shibasis.dev/)

An apprentice at the imperial workshop gets a blank sheet for the first time. There is room for one view of Fatehpur Sikri. Who goes in the foreground?

The chapter is a continuous first-person WebGL 2 world. It opens on a live view of the palace at sunset. The arrows cycle through five scenes. **Begin journey** takes the painter in by boat at dawn. **Explore on foot** and **Photo mode** use the view and time you selected. **Continue** opens your last save. **Replay lake arrival** keeps your work and returns to dawn.

The painter’s route is optional. In the market, lift the dyer’s indigo, decide who gets the shade, stamp a border and balance a silver rupee. In the workshop, grind colour and listen to a Sanskrit reader and a Persian scribe looking for a phrase. Across the pool, join a discussion about a picture. Play a short game of Pachisi against an opponent on the paving, call the terrace flock or look for Yusuf by ear. Return to an hour whenever you like. There is no countdown.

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

On touch, drag the left circle, swipe the world to look, and use the oar, brush and context buttons. A standard gamepad can move and look with the sticks. Use A to interact, B to jump or back out, X to sketch, Y for the map, right trigger to run, and Start to pause.

The dyer, printer, money changer and colourist unlock indigo, a patterned border, silver rosettes and flecks of gold. In the book, move a figure directly on the page, choose its size, set the horizon and adjust the frame. Sign the page to see Zohra’s contribution and take it to the empty frame in the imperial workshop. Your finished page hangs there when you return. A signed miniature downloads as a 1320 × 1680 PNG. The last page, settings and progress stay in this browser. Download a page before starting another.

## Running locally

Use a modern Node.js release such as Node 24, npm and hardware-accelerated Chrome. All runtime assets are in this checkout.

```sh
npm ci
npm run build
npm start
```

Open [localhost on port 4182](http://127.0.0.1:4182/). The server serves the last build. Rebuild after changing source. It binds only to the loopback address. The deployment uses the generated static files in `dist/`.

## Checking a release

```sh
npm run build
npm test
LOW=1 npm test
npm run activities
npm run benchmark
BASE=https://akbar.shibasis.dev QUICK=1 npm test
```

The checks use Playwright with an installed Chrome. They open a temporary port for local checks, exercise the game through the UI, verify exports and reload persistence, then repeat the core flow with touch emulation. `LOW=1` chooses the waterside cart route. `QUICK=1` skips the graphics sweep and 8K photo check. The activities check exercises the entrance, crafts, route guidance, board, flight and signed work on display. It simulates 350 board games and checks 100 paths against the static collision geometry. The benchmark pans on the approaching boat, at the pool and down the cloth lane. It captures all eleven map locations and two full-size JPEGs under `work/`. The inspection interface is enabled only on 127.0.0.1.

To refresh the landscape and portrait loading frames after a camera change, run `npm run build && npm run poster && npm run build`. The loading frames are WebGL captures. The title renders live at up to 4K before switching to the selected playing resolution.

The default preset requests up to 7680 pixels on the long axis within a 33,177,600-pixel budget. Window shape, hardware limits and browser allocation determine the final drawing buffer. Data Saver starts on Auto. Auto varies resolution with frame timing. A full photo requests a separate 7680 × 4320 frame, even on a portrait display. Smaller base maps load first. Sandstone diffuse and normal maps then stream up to 8192² on the paving and 4096² on the walls and dressed stone. Select 4K or Auto when aiming for a steadier frame rate.

### Measured performance

Chrome in headless mode with ANGLE Metal on an Apple M4 Pro, full textures loaded, 15 December 2026. After a 750 ms warm-up, each route samples animation frame timestamps for four seconds. The view rotates on each route and moves forward on the boat and in the market. These are short runs on one computer.

| Route | Browser viewport in CSS pixels | Actual drawing buffer | Mean FPS | 95th percentile frame interval |
| --- | --- | --- | ---: | ---: |
| Lake approach | 1600 × 900 | 7680 × 4320 | 60.0 | 16.8 ms |
| Pool | 1600 × 900 | 7680 × 4320 | 59.8 | 16.7 ms |
| Market | 1600 × 900 | 7680 × 4320 | 60.0 | 16.7 ms |
| Pool | 1600 × 900 | 3840 × 2160 | 60.0 | 16.8 ms |
| Market | 1600 × 900 | 3840 × 2160 | 60.0 | 16.7 ms |
| Ultrawide market | 1680 × 709 | 7680 × 3241 | 60.0 | 16.8 ms |

The viewport and drawing buffer are independent. This measures browser frame delivery during a fixed route. It does not measure the refresh rate of an external display or performance on a physical phone.

## Release

`npm run deploy` rebuilds and publishes the static assets to the Cloudflare Worker `akbar-sikri` on its custom domain. Authenticate Wrangler for the zone owner. If there are multiple accounts, set `CLOUDFLARE_ACCOUNT_ID` in the shell. Credentials, generated builds, intermediate reference material and test output stay outside the repository.

## Reconstruction and credits

This is an interpretation of a composite day in the early 1580s. The lake, roads and distances are compressed. The chamber used for a fictional debate does not establish the location of the Ibadat Khana. The upper terrace is reached through a transition. Conversations are subtitled fiction. Music and wordless singing use Web Audio synthesis alongside field recordings.

The [Pachisi court](https://next.archnet.org/sites/6438) inspired an invented 36-space race with two counters per side. The flying display draws on [Abu’l Fazl’s account of pigeon keeping](https://persian.packhum.org/text/000702051/6). The games, flight patterns, workstations and trade routes are interpretations.

The opening and game share the same architecture, skeletal animation, physical materials, light and planar reflections. The map, some relief designs and miniature figures use generated artwork. The city has 308 character roles with 72 on walking routes, including carriers with animated loads. Time and location determine who is present. Repeated base models, costumes and motion clips are visible on close inspection. Some character, geometry and motion work was adapted from [Konark](https://github.com/shibasis0801/konark). The pause menu and title screen contain the full source list, licence links, museum object records and interpretation notes. See [the credits source](src/pages.js) and [the rendering code](src/engine.js).

The optional material preparation scripts `tools/assets.mjs` and `tools/props.mjs` use the separate study kit and original Poly Haven maps under `work/`. `tools/lod.mjs` regenerates the lightweight prop indices from the checked-in glTF files. `tools/relief.mjs` rebuilds the normal map for the carved bands. None of these steps are required to build or play.
