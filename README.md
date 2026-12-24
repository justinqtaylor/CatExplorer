# CatExplorer

A 3D game about being a cat. Find things to play with, fill your fulfillment meter, and a portal opens to the next level.

Level 1 is a farm in the west of Ireland, with a cottage and a round tower to get into. Level 2, a hut in the Swiss Alps, is an unfinished draft that players can't reach yet; see [LEVEL2.md](LEVEL2.md). Ideas for later levels are in [LEVELS.md](LEVELS.md).

## Play

Double-click `Play CatExplorer.bat`, or run:

```
npm install
npm start
```

It needs Node 18 or newer, and a browser with hardware acceleration. `npm run build` writes a static site to `dist/` that any web host can serve.

To try the Level 2 draft, double-click `Play Level 2 (testing).bat`.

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

## Secrets in Level 1 (spoilers)

- **The cottage** starts shut. Stand at the red half-door and paw it open.
- **The shelves**: things don't break when you paw them. They shuffle to the edge, topple, and break on the floor.
- **The old lady** by the fire pets you if you sit on her lap. A timer shows how long is left, then she sends you off.
- **The gold key** is in the jug that rattles, on the dresser. It opens the round tower, out west past the sheep.
- **The tower** has rats, worth more than mice, and a treasure chest at the top with a gold collar. The cat keeps the collar on in later levels.
- **The dog** is asleep somewhere in the yard. Pounce on its tail.
- **The chicks** follow one of the hens around. Stand still near them and they climb aboard.
- **The lambs and the calf** are out with their mothers. Stand still and they come to see what you are.

## Where things are

| Path | What it holds |
|---|---|
| `src/core/` | Game loop, input, sound, HUD, collisions, particles |
| `src/entities/` | The cat, camera and animals |
| `src/world/` | Reusable terrain, sky, water, plants, building kit and portal |
| `src/levels/farm/` | Level 1. `layout.js` is the map, `toys.js` holds the outdoor toys, `housetoys.js` the door, shelves, lap, high places, dog and tower. `babies.js` the chicks, lambs and calf. `cottage.js` and `tower.js` build the two interiors |
| `src/levels/alps/` | Level 2, a draft. `layout.js` is the map, `weather.js` the storms, `urs.js` the man, `lines.js` everything he says |
| `src/levels/toy.js` | What every toy and every lap has in common |
| `src/core/music.js` | The soundtrack: three original tunes in the style of Irish slow airs, written as text you can edit |
| `src/levels/index.js` | Level order |
| `scripts/`, `.githooks/` | Publishing to the website |

All models, textures and sounds are generated in code, so there are no asset files.

To tune how fast the meter fills, change `cap` in `src/levels/farm/index.js` and the points passed to `earn(...)` in `toys.js` and `housetoys.js`.
