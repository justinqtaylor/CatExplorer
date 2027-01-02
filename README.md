# CatExplorer

A 3D game about being a cat. Find things to play with, fill your fulfillment meter, and a portal opens to the next level.

You play as Cali or Tabby, and can change cats at any time from the pause menu.

Level 1 is a farm in the west of Ireland, with a cottage and a round tower to get into. Level 2 is a hut in the snow of the Swiss Alps; see [LEVEL2.md](LEVEL2.md). Level 3 is Salt Cay, a small island in the Turks and Caicos; see [LEVEL3.md](LEVEL3.md). Level 4 is a Christmas market at night in Sibiu, Romania; see [LEVEL4.md](LEVEL4.md). Ideas for later levels are in [LEVELS.md](LEVELS.md).

## Play

Double-click `Play CatExplorer.bat`, or run:

```
npm install
npm start
```

It needs Node 18 or newer, and a browser with hardware acceleration. `npm run build` writes a static site to `dist/` that any web host can serve.

To go straight to Level 2, 3, 4 or 5 while testing, double-click `Play Level 2 (testing).bat` and so on. For everybody else a level opens once they have walked through the portal in the one before it.

## Publishing

The game is live at [thefullpanel.com/cat](https://www.thefullpanel.com/cat). Pushing `main` publishes it:

1. A pre-push hook builds the commit being pushed. Uncommitted changes are left out.
2. It replaces `public/cat` on the latest `main` of the TheFullPanel repo and pushes that. Nothing else in the site changes.
3. Vercel deploys the site.

If the build or the site push fails, the game's push stops too, and the live site stays as it was.

- **Turn it on, once per clone:** `npm install`, then `git config core.hooksPath .githooks`
- **Push without publishing:** `git push --no-verify`, or push any branch other than `main`
- **Publish the current commit without a push:** `npm run publish:site`
- **Undo a release:** `git revert` the commit here and push. Do not go back to a version from before December 27, 2026, 2 pm: until then the game deleted every saved find that it did not know, so newer finds would be lost for good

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
| F | Sense nearby fun. What is behind the cat gets an arrow at the edge of the screen |
| Tab | List of things to play with, one card for each. The mouse wheel or the arrow keys turn the page (on Salt Cay, one page for each part of the island) |
| M | Meow |
| Q | Quests, and everything else there is to do |
| B | Map, on Salt Cay. Drag it, scroll to look closer, and click a donkey's head to go there |
| P | Take a picture. The game stands still, and the picture is saved with the downloads |
| Esc | Pause menu: levels, cats, what they wear, who comes along, finds, achievements, settings |

Gamepads work too.

## What is remembered

- **Levels:** any level you have reached can be picked from the title screen or the pause menu. The game opens with the one you played last. The link under the list unlocks all levels with a code (`CODE` in `src/core/menu.js`).
- **Points:** the fulfillment of each level and how far every thing in the Tab list has got, so she can stop and go on another day. A level that was finished opens its portal again. "Start it again" in the pause menu starts that level at 0. (`src/core/progress.js`)
- **Things you found:** the gold collar, the penguin card, the Santa hat, the fox pup, the wooden cat and the rest stay with you in every level. The list is in `src/core/pockets.js`.
- **The menu** has one page for each kind of thing (`src/core/menu.js`). A level can add pages of its own with a key that opens them, as Salt Cay does with the map.
- **Quests** (Q): every goal of a level, in two lists, to do and completed. The cat can follow one of them, and then the way to it is marked. The list is in `src/core/log.js`, which also says how to add a quest. When something is completed, a notice says so.
- **Buddies:** the pause menu shows who has joined you, so far the fox pup and the silver key anole, and lets you choose who comes along. The list is in `src/core/buddies.js`; a new friend needs one entry there.
- **What she wears:** the pause menu has a switch for everything to wear that has been found, and shows the cat with it on. The list is in `src/core/outfit.js`, which also says how to add something.
- **Achievements:** listed in the pause menu, and announced in the top right corner when one is earned. Each is given once. The list is in `src/core/awards.js`; `game.award('name')` gives one.

All of it is kept in cookies for the game's own folder, with a copy in the browser's storage, because Safari deletes cookies after seven days. "Give everything back" in the pause menu clears finds, achievements, points and the story of the man in the hut, but does not lock any levels.

Closing the page once a level has begun asks first, because Cmd+W is so close to walking.

## Secrets in Level 1 (spoilers)

- **The cottage** starts shut. Stand at the red half-door and paw it open.
- **The shelves**: things don't break when you paw them. They shuffle to the edge, topple, and break on the floor.
- **The old lady** by the fire pets you if you sit on her lap. A timer shows how long is left, then she sends you off.
- **The gold key** is in the jug that rattles, on the dresser. It opens the round tower, out west past the sheep.
- **The tower** has rats, worth more than mice, and a treasure chest at the top with a gold collar. The cat keeps the collar on in later levels.
- **The dog** is asleep somewhere in the yard. Pounce on its tail.
- **The old rope** from under water in Level 3, laid in front of the sleeping dog: he takes the other end. See "Adrift" in [LEVEL3.md](LEVEL3.md).
- **The chicks** follow one of the hens around. Stand still near them and they climb aboard.
- **The lambs and the calf** are out with their mothers. Stand still and they come to see what you are.
- **Across the river**, over the stone bridge, are a few small things that explain themselves: a field gate to ride on, a meadow of dandelion clocks, stacks of drying turf and an old tractor.
- **The barn loft** holds an old tweed cap in the hay, which she can wear. There is no hint how to get up there.

## Where things are

| Path | What it holds |
|---|---|
| `src/core/` | Game loop, input, sound, HUD, collisions, particles. `walls.js` keeps the camera out of walls. Whatever has to be heard (a whimper, an echo, a rattle) calls `audio.hark()` for as long as it lasts, and the music fades out for it. `audio.from()` lets a sound come from its side |
| `src/entities/` | The two cats (`cats.js`, `catModel.js`), the camera and the animals. `pup.js` is the fox pup that follows the cat, `anole.js` the silver key anole that rides on her back, `worn.js` the hat, scarf and collar, `strawhat.js` the hat from Salt Cay, `stance.js` keeps feet on the ground |
| `src/world/` | Reusable terrain, sky, water, plants, building kit and portal |
| `src/levels/farm/` | Level 1. `layout.js` is the map, `toys.js` holds the outdoor toys, `housetoys.js` the door, shelves, lap, high places, dog and tower. `babies.js` the chicks, lambs and calf. `cottage.js` and `tower.js` build the two interiors. `pond.js` is what comes up when somebody stands still at the pond with the orb from Level 5 (a surprise, no hint anywhere, 3 points once). `wool.js` is what the old lady does with the glowing ball of yarn from Level 4 when the cat lets it go in front of her chair (a surprise as well, 3 points once). `river/` is what there is across the river, `loft.js` the find in the barn |
| `src/levels/alps/` | Level 2. `layout.js` is the map, `weather.js` the storms, `urs.js` the man, `lines.js` everything he says, `wood.js` the wood and the fox, `tooth.js` the rock tower, `secrets.js` the seven secrets, `huttoys.js` the cuckoo clock, the rolling cheese and the crockery, `horn.js`, `sledge.js`, `washing.js` and `ermine.js` the toys around the hut, `rocks.js` the rocks and the shelter they give, `cave.js` and `colony.js` the penguins |
| `src/levels/beach/` | Level 3. `layout.js` is the map, `island.js` and `sites.js` the island and what stands where, `truth.js` the traced map (made by `tools/map`), `land.js`, `tile.js` and `grown.js` the ground and the plants round the cat, which are made while she walks, `homes.js` the kinds of houses in the villages, `minimap.js` both maps, `stops.js` the three places the pause menu takes you to, `hideyard.js` the yard of Pirates Hideaway, `reeftoys.js` what there is to do at the Coral Reef Bar & Grill (the building is `town/reef.js`), `sea.js` the tide and the waves, `salina.js` and `ponds.js` the salt ponds, `town.js` and `town/` the buildings, `roamers.js` the donkeys and the island cats, `foals.js` the young donkeys to ride, `carts.js` the golf carts, `elder.js` the old man by the road and `tales.js` everything he says, `letter.js` the letter from Urs, `mosaic.js` the sea glass window, `hermits.js` the hermit crabs, `wall.js` the two on the sea wall, `rug.js`, `quilt.js` and `nest.js` the Brown House, `indoors.js` the White House, `hidetoys.js` Pirates Hideaway, `airport.js` and `power.js` those two, `far.js` the kite, the lookout, the lost foal and the places on the map, `blowhole.js`, `flamingos.js`, `toys.js` and `wild.js` the rest of the play, `music.js` the music `isle/` has the things to do between the town, the airport and the two ends, one file each |
| `src/levels/market/` | Level 4. `place.js` has the names of the real place and the edge of the map, `world.js` reads the finished market, `matter.js` is how it is drawn, `light.js` the calculated light, `air.js` the lamps, snow, footprints and wet stones, `folk.js` and `lines.js` the seven people behind the stalls and everything they say, `stalls.js` and `stalls2.js` what the cat does there, `goods.js` and `things.js` what she carries, `crowd.js` and `visitors.js` the visitors, `look.js` the Photo setting, `music.js` the music. Its files are in `public/photo/market/`, made by `tools/market/` |
| `src/studio/`, `server/` | Your own cat, made after a picture. Not live yet, see [OWNCAT.md](OWNCAT.md) |
| `src/levels/toy.js` | What every toy and every lap has in common |
| `src/levels/knock.js`, `crockery.js` | Things that can be pushed off a shelf, and the pots, cups and books themselves. Used by the cottage and the hut |
| `src/photo/` | The Photo setting of Level 3: textures, calculated light, realistic people, scanned things. Its files are in `public/photo/` |
| `tools/` | How those files were made. Not needed to play or to publish. `tools/check` plays every level for a moment and says what is wrong |
| `src/core/music.js` | The soundtrack: three original tunes in the style of Irish slow airs, written as text you can edit |
| `src/levels/index.js` | Level order, and the picture of each level |
| `scripts/`, `.githooks/` | Publishing to the website |

All sounds, and all models and textures of the normal settings, are generated in code. The pictures in the list of levels were taken inside the game. Only the Photo setting of Level 3, and Level 4 in every setting, use free textures and models from elsewhere; [LEVEL3.md](LEVEL3.md) and [LEVEL4.md](LEVEL4.md) say which.

The message that opens Level 1 is in `src/levels/farm/dedication.js`; `src/core/dedication.js` puts it on the screen. On a phone or tablet it also says to open the game on a computer. To drop it, remove `dedication` from the farm in `src/levels/index.js`.

To tune how long a level takes, change `goal` in `src/levels/farm/index.js` (150 points open the portal on the farm and in the Alps, 400 on Salt Cay, 140 at the market; for Level 5 it is 650, in `src/levels/ship/goal.js`). If you raise it later, write the old number into `before`: then a portal that was open stays open. To tune each toy, change its `cap` there and the points passed to `earn(...)` in `toys.js` and `housetoys.js`.
