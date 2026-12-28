# CatExplorer: level roadmap

Every level shares one loop: **find things to play with → fill the fulfillment meter → a portal opens → next level.**
Each new level should add one twist to that loop.

| # | Level | Twist | Status |
|---|-------|-------|--------|
| 1 | The Irish Farm | Learn to play. No pressure, just explore. Hidden: a cottage, a gold key, a tower | Built |
| 2 | [The Mountain Hut](LEVEL2.md) | Timing: play between snowstorms, and make friends with the man in the hut | Built |
| 3 | [Salt Cay](LEVEL3.md) | The tide: the sea comes and goes, and what it uncovers is only there for a while | Built |
| 4 | [The Christmas Market](LEVEL4.md) | Favors: small things go from stall to stall in her mouth, and each leads to the next person | Built |
| 5 | The Kittiwake, a ship in deep space ([plan](LEVEL5.md)) | Weight: every few minutes the engines rest, and everything floats, the cat too | Being built |
| – | The Cat Colony | Competition: other cats use up the toys | Idea |
| – | The Lava Level | Traversal: the ground is the danger | Idea |

The order of the two remaining ideas is not decided. A level that is being built goes into `DRAFTS` in `src/levels/index.js`: it opens on your own computer only, and is not part of the website.

## The ideas (from Justin)

### The Cat Colony
A level with a bunch of other cats, where you compete to play with things before they do.

### The Alpine Meadow
An alpine meadow where you have to take shelter between snowstorms, then go out and play.

This became Level 2, set on a snowy mountain with a hut and a bearded recluse. The plan is in [LEVEL2.md](LEVEL2.md).

### The Lava Level
A lava level where you have to traverse treacherous terrain.

## Design questions to settle (suggestions, not decisions)

**Cat Colony**
- Does a toy that a rival reaches first disappear, or go on cooldown? A cooldown avoids unwinnable states.
- Do rivals have their own meters (a race), or do they only drain the shared supply of toys?
- Can you hiss, steal or distract? Meow (M) already exists and could become a tool here.
- Rival personalities could make it readable: a lazy one, a fast one, one that follows you.

**Lava Level**
- Falling in: respawn at the last safe ledge, as the river does in Level 1, perhaps with a fulfillment cost.
- Hazards to consider: sinking rocks, crumbling ledges, geysers that launch you, timed lava surges.
- Toys on hard-to-reach ledges make the traversal itself the reward.

## Adding a level in code

1. Create `src/levels/<name>/index.js` exporting a class with the same shape as `src/levels/farm/index.js`.
2. Add it to `LEVELS` in `src/levels/index.js`, with a picture of 640 by 400. The portal of the level before leads to it, and it shows up in the list of levels behind a padlock until somebody has walked through.
3. Keep an unfinished level out of `LEVELS` on `main`: whatever is in that list goes to the website with the next push.

Ready to reuse: `game.found({ icon, title, text })` shows the big "You found…" card, `game.keep(id)` puts one of the things in `src/core/pockets.js` in the cat's pocket for good, `hud.timer(...)` shows a countdown, and `hud.say(who, text)` opens the speech box. An activity with `behind: 'house'` stays hidden in the list until that place is found. `src/levels/toy.js` has the base class for toys and for laps. The gold collar carries over to every later level.
