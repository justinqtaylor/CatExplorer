# CatExplorer: level roadmap

Every level shares one loop: **find things to play with → fill the fulfillment meter → a portal opens → next level.**
Each new level should add one twist to that loop.

| # | Level | Twist | Status |
|---|-------|-------|--------|
| 1 | The Irish Farm | Learn to play. No pressure, just explore | Built |
| – | The Cat Colony | Competition: other cats use up the toys | Idea |
| – | The Alpine Meadow | Timing: play between snowstorms | Idea |
| – | The Lava Level | Traversal: the ground is the danger | Idea |

The order of the three ideas is not decided.

## The ideas (from Justin)

### The Cat Colony
A level with a bunch of other cats, where you compete to play with things before they do.

### The Alpine Meadow
An alpine meadow where you have to take shelter between snowstorms, then go out and play.

### The Lava Level
A lava level where you have to traverse treacherous terrain.

## Design questions to settle (suggestions, not decisions)

**Cat Colony**
- Does a toy that a rival reaches first disappear, or go on cooldown? A cooldown avoids unwinnable states.
- Do rivals have their own meters (a race), or do they only drain the shared supply of toys?
- Can you hiss, steal or distract? Meow (M) already exists and could become a tool here.
- Rival personalities could make it readable: a lazy one, a fast one, one that follows you.

**Alpine Meadow**
- How is a storm announced? Wind, darkening sky and cowbells would let players read it without a timer.
- What happens if you are caught out: lose fulfillment, or a warmth meter that runs down?
- Shelters (hut, hollow log, under a cow) could have small toys inside, so waiting is not dead time.

**Lava Level**
- Falling in: respawn at the last safe ledge, as the river does in Level 1, perhaps with a fulfillment cost.
- Hazards to consider: sinking rocks, crumbling ledges, geysers that launch you, timed lava surges.
- Toys on hard-to-reach ledges make the traversal itself the reward.

## Adding a level in code

1. Create `src/levels/<name>/index.js` exporting a class with the same shape as `src/levels/farm/index.js`.
2. Add it to the list in `src/levels/index.js`. The portal always leads to the next entry in that list.
