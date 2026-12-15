# Akbar · A Day in Sikri

[Play the chapter at akbar.shibasis.dev](https://akbar.shibasis.dev/)

An apprentice at the imperial workshop gets a blank sheet for the first time. There is room for one view of Fatehpur Sikri. Who goes in the foreground?

The chapter is a continuous first-person WebGL 2 world. You can walk ashore with the boatman, choose who gets the shade in the market, weigh silver, listen to a Sanskrit reader and a Persian scribe, linger over a discussion about an image, and follow a singer to Anup Talao. Come back to an hour whenever you want. The chapter has no countdown or compulsory route.

![Anup Talao at sunset, captured in the running game](docs/anup-talao.jpg)

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Walk, run | WASD, Shift |
| Look | Click the world to capture the pointer, move the mouse or use the arrow keys |
| Jump, crouch | Space, C |
| Act, advance a line | E or left click while captured |
| Keep the pulse | R, or E by the singer when prompted. Four even taps change his phrase |
| Sketch, reopen the page | F or right click while captured, B |
| Map, hour | M, T |
| Photograph, hide the HUD | P, H |
| Mute, frame times | V, G |
| Pause or back | Escape. Q also pauses |

On touch, drag the left circle, swipe the world to look, and use the brush and context buttons. A standard gamepad can move and look with the sticks. Use A to interact, B to jump or back out, X to sketch, Y for the map, right trigger to run, and Start to pause.

The printer shares a border. Balance the rupee to unlock a silver finish. In the book, move a figure directly on the page, choose its size, set the horizon and adjust the frame. Sign the page to see Zohra’s contribution. A signed miniature downloads as a 1320 × 1680 PNG. The last page, settings and progress stay in this browser. Download a page before starting another.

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
npm run benchmark
BASE=https://akbar.shibasis.dev QUICK=1 npm test
```

The checks use Playwright with an installed Chrome. They open a temporary port for local checks, exercise the game through the UI, verify exports and reload persistence, then repeat the core flow with touch emulation. `LOW=1` chooses the waterside cart route. `QUICK=1` skips the graphics sweep and 8K photo check. The benchmark pans over the court and moves down the cloth lane, then records all ten map locations and two full-size JPEGs under `work/`. Its inspection interface is enabled only on 127.0.0.1.

The default preset requests up to 7680 pixels on the long axis within a 33,177,600-pixel budget. Window shape, hardware limits and browser allocation determine the final drawing buffer. Data Saver starts on Auto. Auto varies resolution with frame timing. A full photo requests a separate 7680 × 4320 frame, even on a portrait display. Smaller base maps load first. Sandstone diffuse and normal maps then stream up to 8192² on the paving and 4096² on the walls and dressed stone. Select 4K or Auto when aiming for a steadier frame rate.

### Measured performance

Chrome in headless mode with ANGLE Metal on an Apple M4 Pro, full textures loaded, 15 December 2026. After a 750 ms warm-up, each route samples animation frame timestamps for four seconds. The view rotates on both routes and moves forward on the market route. These are short runs on one computer.

| Route | Browser viewport in CSS pixels | Actual drawing buffer | Mean FPS | 95th percentile frame interval |
| --- | --- | --- | ---: | ---: |
| Pool | 1600 × 900 | 7680 × 4320 | 59.8 | 16.7 ms |
| Market | 1600 × 900 | 7680 × 4320 | 59.3 | 16.8 ms |
| Pool | 1600 × 900 | 3840 × 2160 | 60.0 | 16.7 ms |
| Market | 1600 × 900 | 3840 × 2160 | 60.0 | 16.7 ms |
| Ultrawide market | 1680 × 709 | 7680 × 3241 | 60.0 | 16.8 ms |

The viewport and drawing buffer are independent. This measures browser frame delivery during a fixed route. It does not measure the refresh rate of an external display or performance on a physical phone.

## Release

`npm run deploy` rebuilds and publishes the static assets to the Cloudflare Worker `akbar-sikri` on its custom domain. Authenticate Wrangler for the zone owner. If there are multiple accounts, set `CLOUDFLARE_ACCOUNT_ID` in the shell. Credentials, generated builds, intermediate reference material and test output stay outside the repository.

## Reconstruction and credits

This is an interpretation of a composite day in the early 1580s. The lake, roads and distances are compressed. The chamber used for a fictional debate does not establish the location of the Ibadat Khana. The upper terrace is reached through a transition. Conversations are subtitled fiction. Music and wordless singing use Web Audio synthesis alongside field recordings.

The title and map are illustrations. Gameplay uses original procedural architecture, skeletal animation, physical materials and planar reflections. Some character, geometry and motion work was adapted from [Konark](https://github.com/shibasis0801/konark). The pause menu and title screen contain the full source list, licence links, museum object records and interpretation notes. See [the credits source](src/pages.js) and [the rendering code](src/engine.js).

The optional material preparation scripts `tools/assets.mjs` and `tools/props.mjs` use the separate study kit and original Poly Haven maps under `work/`. `tools/lod.mjs` regenerates the lightweight prop indices from the checked-in glTF files. `tools/relief.mjs` rebuilds the normal map for the carved bands. None of these steps are required to build or play.
