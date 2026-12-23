# CatExplorer

A 3D game about being a cat. Find things to play with, fill your fulfillment meter, and a portal opens to the next level.

Level 1 is a farm in the west of Ireland. Ideas for later levels are in [LEVELS.md](LEVELS.md).

## Play

Double-click `Play CatExplorer.bat`, or run:

```
npm install
npm start
```

It needs Node 18 or newer, and a browser with hardware acceleration. `npm run build` writes a static site to `dist/` that any web host can serve.

## Publishing

The game is live at [thefullpanel.com/cat](https://www.thefullpanel.com/cat). Pushing `main` publishes it:

1. A pre-push hook builds the commit being pushed. Uncommitted changes are left out.
2. It replaces `public/cat` on the latest `main` of the TheFullPanel repo and pushes that. Nothing else in the site changes.
3. Vercel deploys the site.

If the build or the site push fails, the game's push stops too, and the live site stays as it was.

- **Turn it on, once per clone:** `npm install`, then `git config core.hooksPath .githooks`
- **Push without publishing:** `git push --no-verify`, or push any branch other than `main`
- **Publish the current commit without a push:** `npm run publish:site`
- **Undo a release:** `git revert` the commit here and push

Don't edit `public/cat` in the site repo; the next push replaces it. The work happens in `scripts/publish-site.mjs`.

## Controls

| Key | Action |
|---|---|
| W A S D | Move |
| Mouse | Look, scroll to zoom |
| Shift | Sprint |
| Space | Jump |
| Click or E | Paw, pounce, play |
| C or right click | Stalk quietly |
| Q | Sense nearby fun |
| Tab | List of things to play with |
| M | Meow |
| Esc | Pause and settings |

Gamepads work too.

## Where things are

| Path | What it holds |
|---|---|
| `src/core/` | Game loop, input, sound, HUD, collisions, particles |
| `src/entities/` | The cat, camera and animals |
| `src/world/` | Reusable terrain, sky, water, plants, building kit and portal |
| `src/levels/farm/` | Level 1. `layout.js` is the map, `toys.js` is everything you can play with |
| `src/levels/index.js` | Level order |
| `scripts/`, `.githooks/` | Publishing to the website |

All models, textures and sounds are generated in code, so there are no asset files.

To tune how fast the meter fills, change `cap` in `src/levels/farm/index.js` and the points passed to `earn(...)` in `toys.js`.
