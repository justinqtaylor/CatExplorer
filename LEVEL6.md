# Level 6: Provincetown

Provincetown, Massachusetts, at the tip of Cape Cod: Commercial Street along the harbor and Bradford Street one block behind it. Justin chose the place on December 30, 2026. On December 31 he said yes to the fog and added High Pole Hill with the Pilgrim Monument, the inclined elevator up to it, and Race Point Beach as an area of its own.

State, December 31, 2026: the stretch from 170 to 356 Commercial Street can be walked (`src/levels/town`, address `/?level=town` on the development server). Streets, houses, trees, piers and harbor come from the data. The 400 m from the Universalist church past Town Hall to Lopes Square are built by hand after photos: about 50 fronts, Town Hall, the church, the square with its benches, poles and wires, flags, terraces. The rest still has invented fronts. About 60 people walk there, and Lewis Brothers can be entered. MacMillan Pier is built after the satellite picture: 390 m long, with the stands on the right side, floats, two whale-watch boats and the harbormaster's house. No animals or things to do yet. What is marked *(proposal)* has not been decided.

Where things are: `houses.js` builds every house from the data, `looks.js` says how the hand-made fronts look, `kit.js` has the parts they are made of (windows, shop fronts, awnings, porches, stairs), `signs.js` the writing and the flags, `hall.js` Town Hall and the church, `street.js` what stands in the street, `matter.js` the materials and the rooms behind the shop windows.

## The place, from real data

| What | Source | What it gives |
|---|---|---|
| The two streets | OpenStreetMap (ODbL: has to be named on the Credits page) | their exact line, lanes, piers, shore |
| 1,260 roofs within 45 m of them | MassGIS Building Structures | outline and place of every house |
| Lots | MassGIS property records | house number, year built, number of stories, style. Owners' names were left out on purpose |
| 885 entries for the two streets | Massachusetts Historical Commission inventory | name, year, style and use of the old buildings |
| Heights | USGS laser scans of 2011 | ground, height and shape of the roofs |
| Looks | Google Street View and photos | for looking only, nothing of it goes into the game |

Everything lies in `docs/provincetown` of the archive: `plan.py` finds the spot of each house number, `map.py` draws the map. Terms of the state data still have to be confirmed before anything made from it goes live.

Size: true to scale like Salt Cay. From 74 to 494 Commercial Street it is 2 km as the crow flies, with about 660 houses. 428 of the 1,260 houses are older than 1870.

## What makes it look like Provincetown

Gray cedar shingles and white clapboard, gable ends to the street, dormers and small porches, white picket fences with hydrangeas, brick sidewalks level with the road, a street barely wider than two carts (22 feet when it was laid out in 1835), poles with a tangle of wires, awnings and hanging signs, narrow lanes with the harbor at the end of them.

Buildings that need their own model: Town Hall (260, from 1886) with the benches in front, the Universalist church (236, from 1847), the old Center Methodist church, now the library (356, from 1861), the Pilgrim church (258, from 1843), the corner at Lopes Square, a wharf shed or two, the old schoolhouse (494, from 1844), the octagon house (74). The Pilgrim Monument stands above it all and can be seen from everywhere, and it can be climbed, see "The hill, the lift and the tower".

Shops get invented names. No real brands or shop signs, and no real living people, with one exception: Jake Wildwood, a friend, plays in the street (see below).

## History that can be used

- Commercial Street used to be **Front Street**, Bradford Street **Back Street**.
- From the 1850s on, about 30 houses were **floated across the harbor** from the village on Long Point, on rafts or on casks (the accounts differ). A blue and white plaque of a house on a raft marks the ones that are left, most of them in the West End. The site *Building Provincetown* lists under them: 18, 24, 26, 34, 37, 43, 45, 46, 49, 51 to 53, 56, 58, 59 and 61 Commercial Street and 2 Carver Street. Not every one of them is certain.
- July 1873: the first **train**. Passengers could take it until July 1938, freight went on until 1960. Whether the tracks still ran out onto the wharf in 1937 has to be checked against photos.
- 1900: a fleet of 261 ships and 34 wharves.
- 1907: the schooner **Rose Dorothea** won the Lipton Cup. A model of her at half her size stands inside the library, up on the second floor.
- 1915: a theater in a fish house at the end of a wharf.
- 1937: **Old Sharktooth**, a tomcat that nobody could catch. The Boston Globe wrote about him on October 25, 1937: he dug clams, cracked the shells and took the bait out of the wire traps. **Martha Atkins** (1869 to 1952), who lived at 214 Commercial Street across from the post office, stood up for the town's cats and once kept watch at Town Hall for a whole day. She also defended the pigeons and gulls, and what she left paid for the first animal shelter on the Cape. Nobody knows what became of Old Sharktooth.

## The twist: fog (decided December 31, 2026)

Now and then fog comes in from the harbor. While it lies on the street, the street is the one of October 1937: gaslight colors, wharves and fish sheds where there are parking lots now, the train out on the wharf, nets drying, no crowds. When it lifts, today is back. What she moves, opens or hides in one of the two is still so in the other, as far as that makes sense: a loose board in a wharf shed, a jar in a wall, a cat door.

Old Sharktooth is only there in the fog. At first he is a shape on a roof, then a teacher: cracking clams, taking the bait without the trap closing, the ways over the roofs. The wire traps are the thread of the story. She lets them snap empty and leaves them empty, and nobody is ever hurt or killed, neither in sight nor in words. What becomes of Old Sharktooth in the end is left open. A portal may have something to do with it.

This makes both the history and the two streets matter, and most of the houses are the same in both times, so it does not cost a second town.

## The town of today (decided December 31, 2026)

- **The lift:** the inclined elevator from the Bas Relief Park on Bradford Street up High Pole Hill. It has carried passengers since April 2022 and holds 18 people. Sources give a rise of 80 to 85 feet.
- **The hill and the tower:** the Pilgrim Monument, granite, 252 feet and 7 1/2 inches. Inside, 60 ramps and 116 steps go around the walls, past stones given by towns and societies. A lookout with openings runs all around the top.
- **Race Point Beach:** where the road to it leaves the town she faces the road and enters it like a new area, which puts her down in the parking lot at Race Point. The road between is not built. It loads by itself, as the planet does in Level 5, and is a place in Level 6, not a level. Old Harbor Life-Saving Station stands there, brought by barge in 1977. Which animals really live there gets checked first.
- **Pedicabs:** she can ride them up and down Commercial Street.
- **Jake Wildwood** plays on Commercial Street in front of Town Hall. He plays all the Book 1 songs from `music - raw` in track order: acoustic guitar through a small pickup amp, no singing. The music of the level fades out near him, and every song goes on the Credits page. Looks after two photos from Justin (archive, `docs/provincetown/jake`): short dark brown hair, round wire glasses, wide sideburns down to the jaw with the chin and upper lip shaved, a teal and brown plaid flannel shirt over a blue T-shirt, brown trousers with the cuffs turned up, brown leather pull-on boots.

- **People on Commercial Street:** many gay and lesbian couples, many people with dogs, some families, tourists and so on. American urbanites who live there for the summer or visit, stylish in a creative way, and T-shirt families. No robes, jerseys or designer looks. The figures are put together by `tools/people/summer.py` from Microsoft Rocketbox (MIT); who they are and what they wear is in `folk.js`.
- **Drag queens in front of the Post Office Cafe** (303, harbor side). They joke with whoever passes and give the cat a flyer for their show that night. They are invented, not modeled on real performers.
- **MacMillan Pier** (`wharf.js`, `stands.js`): the little stands sell signs, shirts, prints, glass, shells and hats, and the blue one sells whale watches and sunset cruises. She can jump onto the counters, walk down the gangways and board both boats. Names of boats and shops are invented.
- **Shops she can enter:** Lewis Brothers Homemade Ice Cream (310, on the corner of Standish Street, green window frames, shingles; the counter with the ice cream runs along the whole left wall, a bar-height counter in the back closes off the room with the mixers and ice cream makers, two roped lines in front), a fudge shop (276, the cream house beside Town Hall with the brackets under the roof) and some galleries with weird art. The art is our own.

None of this exists in the fog: in 1937 there is no lift, no pedicab and no Jake. The tower was there already, from 1910.

## Other things to do *(proposals)*

- **The floaters:** find the blue plaques in the West End. Each shows one picture of how the houses crossed the harbor.
- **The roofs:** awnings, porch roofs and fences as a second street above the first, slow to find, quick to travel.
- **The schooner in the library:** up into her rigging.
- **Comfy places** to curl up in, as in every level: shop windows, a coil of rope, a porch swing, a bench at Town Hall.
- **The eleven years:** one quiet place, not decided.

## How the look is made (December 31, 2026)

- **Surfaces** are photographed ones from Poly Haven and ambientCG, all CC0, packed by `tools/town/scans.py`; twigs with leaves by `tools/town/leaves.py`. They lie in `public/town`.
- **Light** is traced once and stored: `tools/town/export.cjs`, then `tools/town/bake.py`. Do both again after moving houses or trees.
- **Edges** of road, brick and paving come from `ways.png` through `tools/town/edges.py`. Run it again after changing that picture.
- **Trees** (`trees.js`) are one group per shape, and the ones in sight are picked for every picture. Measured on an RTX 4090 at 1100 x 690: about 2 ms a picture on High, 1 to 1.5 ms on Low.

## Order of work

1. The stretch from 170 to 356 Commercial Street with Bradford Street behind it: 800 m, about 230 houses, Town Hall, Lopes Square and both churches. Houses made from the data, walkable.
2. The landmarks and the shop fronts by hand, against Street View.
3. The hill, the lift and the tower.
4. Pedicabs, people, the place for Jake Wildwood.
5. The fog, 1937 and Old Sharktooth.
6. Race Point Beach.
7. The West End with the floaters, then the East End.

It stays in `DRAFTS` until it is good enough to open.

## Sources

[Provincetown Independent on Martha Atkins](https://provincetownindependent.org/history/2025/11/12/martha-atkins-to-the-rescue/), [Boston Public Library on the cats](https://www.bpl.org/blogs/post/cats-and-conservation-in-the-commonwealth/), [Building Provincetown, the floaters](https://buildingprovincetown2020.org/category/long-point-floaters/), [timeline of the town](https://iamprovincetown.com/history/timeline.html), [Long Point](https://en.wikipedia.org/wiki/Long_Point_(Cape_Cod)), [the railroad](https://en.wikipedia.org/wiki/Provincetown_station), [the lift](https://www.enr.com/articles/50800-rare-inclined-elevator-nearly-complete-at-pilgrim-national-monument), [its opening](https://www.bostonglobe.com/2022/04/12/business/this-engineering-marvel-marks-new-high-provincetown/), [the monument](https://en.wikipedia.org/wiki/Pilgrim_Monument), [Race Point Beach](https://www.nps.gov/caco/planyourvisit/race-point-beach.htm), [the Life-Saving Station](https://www.nps.gov/places/old-harbor-life-saving-station.htm)
