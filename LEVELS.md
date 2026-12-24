# CatExplorer: level roadmap

Every level shares one loop: **find things to play with → fill the fulfillment meter → a portal opens → next level.**
Each new level should add one twist to that loop.

| # | Level | Twist | Status |
|---|-------|-------|--------|
| 1 | The Irish Farm | Learn to play. No pressure, just explore. Hidden: a cottage, a gold key, a tower | Built |
| 2 | [The Mountain Hut](LEVEL2.md) | Timing: play between snowstorms, and make friends with the man in the hut | Draft, testing only |
| – | The Cat Colony | Competition: other cats use up the toys | Idea |
| – | The Lava Level | Traversal: the ground is the danger | Idea |

The order of the two remaining ideas is not decided.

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
2. While it is unfinished, list it under `DRAFTS` in `src/levels/index.js`. It opens with `?level=<name>` on your own computer and is left out of the website.
3. When it is ready, move it to `LEVELS`. The portal always leads to the next entry in that list.

Ready to reuse: `game.found({ icon, title, text })` shows the big "You found…" card, `hud.item(icon, name)` puts a carried item beside the meter, `hud.timer(...)` shows a countdown, and `hud.say(who, text)` opens the speech box. An activity with `behind: 'house'` stays hidden in the list until that place is found. `src/levels/toy.js` has the base class for toys and for laps. The gold collar carries over to every later level.
