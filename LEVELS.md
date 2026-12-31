# CatExplorer: level roadmap

There will be ten levels. Five are built, the sixth is decided, two have an idea, two are open. A level can have several places with a short loading pause in between, such as the ship, the space outside and the small world in Level 5. Those are places, not levels, and nothing in the game is called a chapter.

Every level shares one loop: **find things to play with → fill the fulfillment meter → a portal opens → next level.**
Each new level should add one twist to that loop.

| # | Level | Twist | Status |
|---|-------|-------|--------|
| 1 | The Irish Farm | Learn to play. No pressure, just explore. Hidden: a cottage, a gold key, a tower | Built |
| 2 | [The Mountain Hut](LEVEL2.md) | Timing: play between snowstorms, and make friends with the man in the hut | Built |
| 3 | [Salt Cay](LEVEL3.md) | The tide: the sea comes and goes, and what it uncovers is only there for a while | Built |
| 4 | [The Christmas Market](LEVEL4.md) | Favors: small things go from stall to stall in her mouth, and each leads to the next person | Built |
| 5 | The Kittiwake, a ship in deep space ([plan](LEVEL5.md)) | Weight: every few minutes the engines rest, and everything floats, the cat too | Built |
| 6 | Provincetown, Commercial and Bradford streets ([plan](LEVEL6.md)) | Not decided yet, proposal: fog that brings back the street of 1937 | Research |
| – | The Cat Colony | Competition: other cats use up the toys | Idea |
| – | The Lava Level | Traversal: the ground is the danger | Idea |
| – | Two more | | Open |

The order of the two remaining ideas is not decided. A level that is being built goes into `DRAFTS` in `src/levels/index.js`: it opens on your own computer only, and is not part of the website.

## The eleven years

Wherever the portals take the cat, something has stood still for exactly eleven years, and it starts to move again when she comes. That is a quiet clue to what her journey is for. **Every level mentions it once, and nobody ever says that there is a pattern.** What happened eleven years ago is open. The number is never used for anything else, neither for years nor for minutes or counts (the eleven minutes in Level 5 are older than this rule and stay).

| Level | Where |
|---|---|
| 1 | Only the number, no words: the tear-off calendar on the wall of the cottage, left of the painting, still says April 11 |
| 2 | Urs went up for one summer, eleven summers ago. He carves the cat for eleven years, and then he goes home |
| 3 | Mr. Lightbourne's brother moved away eleven years ago, and nobody has sat on the crate beside him since |
| 4 | Baba Reghina and Bade Ion have not spoken for eleven years, because of a ram. The cat takes him the mitten |
| 5 | The ship left Earth eleven years ago, to the day. Dario has not said a word about his question since then |
| 6 to 10 | One place each |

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

Ready to reuse: `game.found({ icon, title, text })` shows the big "You found…" card, `game.keep(id)` puts one of the things in `src/core/pockets.js` in the cat's pocket for good, `hud.timer(...)` shows a countdown, and `hud.say(who, text)` opens the speech box. An activity with `behind: 'house'` stays hidden in the list until that place is found. What is not in the list at all can go into the level's `hidden.js`: then the thread leads close to it (see the top of `src/entities/thread.js`). Something that only happens because one of the two spells is used at a certain place goes into a file of its own and is hooked in with `new Spelled(...)`, see `src/levels/spells.js`: it is only fetched when the spell is in use there. `src/levels/toy.js` has the base class for toys and for laps. The gold collar carries over to every later level.

## Songs

Real recordings play in the levels that have them, and everywhere else the tunes the game makes by itself (`music.js` of each level). `src/core/soundtrack.js` plays them and says at its top how it goes from one song to the next. Which songs belong to which place is in `songs` of each level, what they are is in the `songs.js` beside it, and the page *Credits* in the menu takes its list from there. There is always music, also while the game is paused, unless it is switched off in the menu. Only where she has to listen for something it fades out, and it comes back afterwards (`hark` in `src/core/audio.js`).

| Where | Songs |
|---|---|
| Farm | outside *Slow Morning*, then *Mistake in Dublin*; barn *Playing Farmer* and *Laying in the Hay*; cottage *Split Rail*; round tower *Misplaced Royalty* |
| Mountain hut | outside *Golden Sky Mountains*, softer in a storm; on the Tooth *Near the Summit*; in the hut and under the snow the old tunes |
| Salt Cay | the old tunes, and *Aberdeen Stomp* on the back of the donkeycorn |
| Christmas market | *Streets of Sant’Ivo* and *Dried Chilis* in turn, none under the ground |
| Kittiwake and what she reaches | shuttle and space *Sunny Walk Sundown*; the small world *An Unfortunate Crash Landing*, then *A Small Town On Pluto*; riding there *The Best Robobull Rider on Mercury*; the caverns *Exploring the Crystal Caverns* |

By Jake Wildwood (a friend, with his permission) except *Streets of Sant’Ivo* by Mid-Air Machine (Free Music Archive, CC BY-SA 4.0, so the file is exactly the one that was published). The originals are in the folder `music - raw`, which stays out of git. To add one: make an MP3 of it (LAME, `-q:a 2`), put it into the `songs` folder of the level, write its entry, and name its place. A song that is not listed on the Credits page must not go out.
