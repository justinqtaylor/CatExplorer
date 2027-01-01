# Level 6: Provincetown

Provincetown, Massachusetts, at the tip of Cape Cod: Commercial Street along the harbor and Bradford Street one block behind it. Justin chose the place on December 30, 2026. On December 31 he said yes to the fog and added High Pole Hill with the Pilgrim Monument, the inclined elevator up to it, and Race Point Beach as an area of its own.

State, January 1, 2027: playable from start to end as a draft (`src/levels/town`, address `/?level=town` on the development server or `Play Level 6 (testing).bat`); players do not see it yet. Commercial and Bradford Street with the lanes between them, MacMillan Pier after the satellite picture, High Pole Hill with the lift and the Pilgrim Monument, and Race Point Beach as an area of its own. Streets, houses, trees and harbor come from the data; the 400 m from the Universalist church past Town Hall to Lopes Square are built by hand after photos. Four houses can be entered or played in: Lewis Brothers, the candy shop, the gallery and the tower. What is marked *(proposal)* has not been decided.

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

### How it works now (built January 1, 2027)

- **When it comes.** By itself, the first time after about four minutes outdoors on Commercial Street or the beach, later every seven minutes or so; it stays three to four minutes, longer while she is busy with something in it. Or whenever she pulls the rope of the **fog bell** at the edge of the beach beside the wharf; the same rope sends it away. A horn answers from the water. It never comes in the middle of a ride, a talk or a nap, and it lifts when she leaves the street or goes into a house.
- **What changes.** The day changes while the fog is so thick that nothing can be seen. Everything that is only there today (people, dogs, drag queens, Jake, pedicabs, signs, bicycles, road paint, cafe tables) is put away with its walls, and crates, barrels, lobster pots, a net on posts, three dories, street lamps, a handcart and a few people in dark wool are there instead. The three shops one can enter are boarded up. `town/fog.js`, `town/past.js`, `town/oldfolk.js`.
- **The cat with one long tooth** (quest, 34 points). Old Sharktooth digs clams on the wet sand, cracks them on a flat rock and then goes ahead to the first wire cage. He hooks the fish out from behind, through the wire, and the door drops on an empty cage. She does the other five in the lanes: hold to pull, let go while the cage rattles. In front of Town Hall sits Martha Atkins on a kitchen chair; she asks the cat to stay out of the cages, and thanks both of them when all six are shut and empty. `town/sharktooth.js`.
- **Back in the present** a board in front of Town Hall tells of the cats of 1937. After the quest it has one sentence more (3 points).
- **True:** the cages, the clams, the bait, the long tooth, the date, Martha Atkins, where she lived, that she sat in front of Town Hall for the cats. **Made up:** everything she says, and how the cages came to be empty. Nobody is hurt, in sight or in words.
- **Left out so far:** the train on the wharf, the fish sheds, ways over the roofs.

## The town of today (decided December 31, 2026)

- **The lift:** the inclined elevator from the Bas Relief Park on Bradford Street up High Pole Hill. It has carried passengers since April 2022 and holds 18 people. Sources give a rise of 80 to 85 feet. During the ride one looks out from inside the cab, past the cat and her friends, over the trees and the town to the harbor.
- **The hill and the tower:** the Pilgrim Monument, granite, 252 feet and 7 1/2 inches. Inside, 60 ramps and 116 steps go around the walls, past stones given by towns and societies. A lookout with openings runs all around the top. At the top she can sit in the gaps of the parapet and look out to all four sides (1 point each); nobody can fall off. Friends ride along in the lift. The caretaker's cottage beside the tower is built from a photo.
- **Race Point Beach:** where the road to it leaves the town she faces the road and enters it like a new area, which puts her down in the parking lot at Race Point. The road between is not built. It loads by itself, as the planet does in Level 5, and is a place in Level 6, not a level. Old Harbor Life-Saving Station stands there, brought by barge in 1977. Which animals really live there gets checked first.
- **Pedicabs:** she can ride them up and down Commercial Street.
- **Jake Wildwood** plays on Commercial Street in front of Town Hall. He plays all the Book 1 songs from `music - raw` in track order: acoustic guitar through a small pickup amp, no singing. The music of the level fades out near him, and every song goes on the Credits page. Looks after two photos from Justin (archive, `docs/provincetown/jake`): short dark brown hair, round wire glasses, wide sideburns down to the jaw with the chin and upper lip shaved, a teal and brown plaid flannel shirt over a blue T-shirt, brown trousers with the cuffs turned up, brown leather pull-on boots.

- **People on Commercial Street:** many gay and lesbian couples, many people with dogs, some families, tourists and so on. American urbanites who live there for the summer or visit, stylish in a creative way, and T-shirt families. No robes, jerseys or designer looks. The figures are put together by `tools/people/summer.py` from Microsoft Rocketbox (MIT); who they are and what they wear is in `folk.js`.
- **What they wear.** 39 figures (`tools/people/summer.py`, garments such as dresses, skirts, open shirts, overalls and bags in `outfits.py`), and `closet.js` deals the clothes out so that hardly two people look alike; cloths and prints are in `fabric.js`. Bags and sunglasses can be taken off each figure.
- **Drag queens in front of the Post Office Cafe** (303, harbor side). They joke with whoever passes and give the cat a flyer for their show that night. They are invented, not modeled on real performers. Built (`drag.js`, figures `tools/people/drag.py`): Anita Nap and Flo Tide stand on the bricks beside the cafe, where the sun gets between the houses. She clicks, they introduce themselves and give her the card (6 points), then seven short jokes (2 points each). Everybody else walks around the place in front of them. `flyer.avif`, `anita.avif` and `flo.avif` are pictures of our own figures.
- **People with dogs.** Built (`dogs.js`, figures `tools/town/dogs.mjs`): ten dogs of five breeds on the leash, eight on the street and two on the pier. They walk beside their people, sit or sniff when those stop, and notice the cat. She can go nose to nose with each; its owner says who it is (2 points each, 20 in all). Who has which dog is in `LEASHED`, by the names of the party in `PARTIES` of `folk.js`. The small breeds are a third larger than life, because the cat is, too. The pictures `dog_*.avif` are of our own figures.
- **MacMillan Pier** (`wharf.js`, `stands.js`): the little stands sell signs, shirts, prints, glass, shells and hats, and the blue one sells whale watches and sunset cruises. She can jump onto the counters, walk down the gangways and board both boats. Names of boats and shops are invented.
- **Shops she can enter:** Lewis Brothers Homemade Ice Cream (310, on the corner of Standish Street, green window frames, shingles; the counter with the ice cream runs along the whole left wall up to the front window, where it turns to the wall with a flap for the staff, a bar-height counter in the back closes off the room with the mixers and ice cream makers, two roped lines in front; a second way in at the back on the right, from Standish Street), a fudge shop (276, the cream house beside Town Hall with the brackets under the roof) and some galleries with weird art. The art is our own.
- **The end** (`index.js`): the goal is 170 of 317 points (225 in the town, 92 at Race Point). The portal stands at the very end of the wharf, with only the harbor behind it. If the meter fills up at Race Point, a line there says where it is. Visitors turn around 15 m before it.
- **At Lewis Brothers** (`scoops.js`): Bea at the register (made up, like everybody in there), a second one at the tubs, a couple at the glass, a mother and child in line, two on the bench with cones. Bea asks the cat to choose the flavor of the week out of three cups on the back counter; the choice stands on a card on the glass and on the board from then on. The big mixer has a green button at her height. 9 points.
- **The benches** (`bench.js`, activity `bench`, 12 points): eleven people sit on eight of the benches, in front of Town Hall, on the square and on the wharf, with coffee, a phone or nothing at all. "Sit with them", and the cat lies down beside them and is stroked; 2 points for each group (notes `bn_0..7`).
- **The harbor gulls** (`harborGulls` in `bench.js`, the shared class in `src/levels/gulls.js`): on the posts of the wharf, at its end and on the sand. Run at them and they fly a circle and come back.
- **Talking** (`listen.js`): whoever has questions to answer (Bea, Theo, Renata, Jake, Martha Atkins, the ranger at Race Point) keeps the cat sitting while they talk. W and S go through the answers, a step to the side or a jump ends it. Anybody new with an `ask` needs `this.ear = new Listen(level, this.tell)`, `this.ear.hold(pos)` after `begin`, and `this.tell.update(dt, this.ear.input)`; otherwise only the first answer can be chosen.
- **The Spoonfish Gallery.** Built (`gallery.js` the room, `art.js` the paintings, `gallerytoys.js` what one can do; the front is house 655 in `looks.js`). The lavender front with the pink windows is real (290 Commercial), gallery, artists and people are made up. Eight oil paintings, five portraits of gulls whose eyes follow the cat, a wave of 323 spoons, a very tall chair, a mobile of tin fish. Renata runs it: click to talk, she tells about four of the works (the floated houses and Hawthorne's school of 1899 are true). Activity `gallery`, 16 points: stand still on the white pedestal by the window and she becomes an exhibit (6, note `ga_cat`); walk through the paint trays and over the canvas in the back, 60 prints in at least two colors, and Renata hangs it (8, note `ga_art`, the prints are kept in localStorage `catexplorer_canvas`; a second picture replaces the first); pounce at the fish (2, note `ga_mob`).
- **The Overhead Gallery.** Built (`overhead.js` the room, `overtoys.js` what one can do, activity `overhead`, 10 points; the front is house 397 in `looks.js`, the white corner shop on the square). Gallery, artist and people are made up. Somebody's whole living room is screwed to the ceiling: sofa with a knitted cat, coffee table with a tin fish in a bowl, fireplace, books, television. What one walks on is its ceiling, with a chandelier that stands upright. Lie down on the round mat (5) and the picture turns over, and the cat walks about on the ceiling until she lies down again or goes out; left and right are swapped for the mouse and the keys meanwhile (`rig.roll` in `entities/player.js`). The chain of the lamp (3), the crystals (2). Wendell, who built it with his sister, answers three questions. It is the fourth and last room the light of the town has space for (`MAX` in `rooms.js`). In 1937 it is boarded up.
- **The candy shop.** Built (`candy.js` the room, `candytoys.js` what one can do; the front is house 273 in `looks.js`, after photos of 276 Commercial; no real shop name on it). In the left window a machine pulls taffy all day, inside are 56 trays of wrapped taffy, a counter with fudge, the copper kettle and the marble table. Theo stands at the counter: click to talk, he tells how taffy and fudge are made and why it is called salt water taffy. Activity `candy`, 12 points: put a paw into the taffy and walk off until it tears (4, note `fu_pull`; the length is shown in feet), jump into the tub, and the pieces fly out and can be kicked around (3, note `fu_tub`), eat Theo's sardines (5, notes `fu_hi`, `fu_fish`). She never gets chocolate: it is poison for cats, and he says so.

- **Pedicabs.** Built (`pedicab.js`): two of them go up and down Commercial Street. Dale drives one of them, she rides beside the passengers' feet or on the seat, and gets 12 points for the ride and what one sees on the way. Real drivers work for tips and say "pay what you like" ([Frommer's](https://www.frommers.com/destinations/provincetown/planning-a-trip)).
- **Race Point Beach.** Built (`src/levels/race`, an own place with the points and notes of the town). The way there: the brown sign where Conwell Street leaves Bradford Street (`away.js`), and a sign at the end of the lot leads back. Heights, paths and grass are real (`tools/town/race.py`). What is there:
  - the parking lot, bathhouse, boardwalk and the white ranger station with the red roof
  - **Old Harbor Life-Saving Station** with the surfboat inside, and a tower with stairs up to the lookout and its telescope (`whales`, 18 points)
  - **the rescue pole** (`buoy`, 12): she rides in the ring over the rope to the mast and back. June, the ranger, tells about it. Everything she says is true: built in Chatham in 1897, cut in two and brought here by barge in 1977, and in February 1978 a great storm went over the old place; men from two stations met halfway on the beach at night and traded brass checks; the drill was done every week; gray seals once had a bounty on them and are back now
  - **seals** on a sandbar (`seals`, 16), one of them comes close when she sits still; **piping plovers** with chicks behind a string fence (`plovers`, 8, only from a distance); gulls and least terns
  - eight things to find at the water (`finds`, 16), dry paws at the edge of the waves (`edge`, 10), four places to curl up (`rnaps`, 12)
- **The land around both places** (`far.js`, `tools/town/far.py`): heights from the USGS, a picture from the air from The National Map, 2,113 houses from the laser scan, and woods where the picture is dark green. All of it is in the public domain. From the lookout of the tower one sees the dunes and the harbor, from Race Point one sees the tower.

None of this exists in the fog: in 1937 there is no lift, no pedicab and no Jake. The tower was there already, from 1910.

## Other things to do *(proposals)*

- **The floaters:** find the blue plaques in the West End. Each shows one picture of how the houses crossed the harbor.
- **The roofs:** awnings, porch roofs and fences as a second street above the first, slow to find, quick to travel.
- **The schooner in the library:** up into her rigging.
- **The eleven years:** one quiet place, not decided.

## How the look is made (December 31, 2026)

- **Surfaces** are photographed ones from Poly Haven and ambientCG, all CC0, packed by `tools/town/scans.py`; twigs with leaves by `tools/town/leaves.py`. They lie in `public/town`.
- **Light** is traced once and stored: `tools/town/export.cjs`, then `tools/town/bake.py`. Do both again after moving houses or trees.
- **Edges** of road, brick and paving come from `ways.png` through `tools/town/edges.py`. Run it again after changing that picture.
- **Parked cars** (`parking.js`, `cars.js`): `tools/town/parking.py` puts the stalls where the aerial picture and OpenStreetMap have them: the rows on the wharf and 90 small lots. They belong to today and are gone in the fog of 1937.
- **Sand, beach grass and lawns** (`blades.js`, using `race/grass.js`): behind the harbor houses the ground is beach up to the walls (`byHarbor` in `street.js`, attribute `aSand` in `matter.js`), everywhere else lawn with real blades near the cat.
- **Things on the sidewalk** (`clutter.js`): folding signs, flower pots, T-shirt racks, postcards, chairs, free-paper boxes, tall flags. They look for free wall between the doors (`DOORS` in `kit.js`) and are made before the people, so that nobody walks through them.
- **Front gardens and the outer streets** (`yards.js`, January 1, 2027): every house that looks at Bradford Street or the outer ends of Commercial Street has its door at the height of the street, steps, bushes and hydrangeas along the wall, a path, and a picket fence, hedge or split rails toward the sidewalk; shops have brick in front and a name that fits the window. Paths and brick are painted into the map of the ways when the level is built. Poles and wires run along both streets (`outerPoles` in `street.js`), on the side where the laser saw them: `tools/town/wires.py` took 203 "trees" out of the data that were really power lines. Run it after `roadtrees.py`.
- **Shop windows**: `tools/town/windows.py` models shelves, pottery, shirts, books, a bar and paintings and takes two pictures of each, back wall and display; `tools/town/windows_pack.py` packs them as `public/town/w0..w5.avif`. The glass in `matter.js` (`inside()`) shows them at their real depth, so they shift when one walks by.
- **Trees** (`trees.js`) are one group per shape, and the ones in sight are picked for every picture. Measured on an RTX 4090 at 1100 x 690: about 2 ms a picture on High, 1 to 1.5 ms on Low.

## Jake Wildwood and the comfy places (December 31, 2026)

- **Jake** (`jake.js`, figure `tools/people/jake.py`) sits in front of Town Hall and plays all 14 songs of Book 1 in track order, 5.5 s of quiet between two. The songs are in `songs/`, `songs.js` has the list `BOOK`. Within 50 m his playing replaces the level's own music and gets louder and moves left and right with the camera (`breath`, `loud`, `pan` in `core/soundtrack.js`).
- **His hands** follow the recording: `tools/music/hands.py` reads plucks, foot taps and the height of the notes from the files into `data/hands.json`. `tools/music/songs.py` converts and measures the songs.
- **Her friends and his playing** (`pals.js`, January 1, 2027). Each of them does this as soon as he plays and she is near, and each gives 1 point the first time.
  - **Kevin** cannot sit still. He races around in front of Jake, spins, bows, hops, sits down to listen, and starts again, at the latest with the next song.
  - **The fox pup** jumps onto the amplifier and from there to Jake's left shoulder, and stays there as long as she is within 6.5 m.
  - **The lizard** climbs over Jake's knee onto the guitar, sits up on its shoulder, nods with Jake's foot and opens his throat fan now and then.
  - All three come back to her when she walks away or when the fog comes.
- **What he says** (wording by Justin, January 1, 2027). About the pup, Kevin, the lizard, and when she curls up in the case, he says one line by himself as it happens, with nothing to click. In a conversation he names the song, and tells about the guitar once. Keep it short.
- **The tip** (4 points). The old coin, 50 lei, comes out of the tin under a counter at the market (Level 4). With it in her pockets she can leave it in the case, either at the case or when Jake asks. Whoever had found the tin before the coin could be kept has it already. It is then out of her pockets; the tin has another one. Coin: Romania, 50 lei, 1991 to 2003, not valid since July 2003.
- **Before the level opens:** his songs must be added to the Credits page (`credits.js`). Jake should see the few lines he says.
- **Sitting:** `sit.js` `sitting(person, height, ...)` seats anybody in the crowd.
- **Rooms behind shop windows** (January 1, 2027): each window used to have its own room, as wide as the window, which repeated when seen from the side. Now `settle()` in `kit.js` groups the panes and glass doors of one wall that are less than 2.4 m apart and sell the same kind of thing; they share one room with two real side walls (`inside()` in `matter.js`). A glass door without a kind takes that of the nearest window.
- **Sandwich boards belong to a house.** `BOARDS` in `clutter.js` is a map from house index to what its board says; a house without an entry gets a tub of flowers. Clothes racks and sale tables stand only at clothes shops (`wears`). Whoever renames a shop in `looks.js` also checks its board and its windows.
- **House windows:** `tools/town/homes.py` renders twelve dressed windows (curtains, shades, blinds, geraniums, a model boat) and four rooms behind them; `w6.avif`, `w7.avif`. `Bag.quad` in `kit.js` writes into the kind number which one a window shows; a house keeps to one or two ways (`taste`). In 1937 some of them are lit from inside.
- **People beyond the middle of town:** parties `bradford`, `west` and `east` in `folk.js`. New parties go at the end of the list: the place in the list decides where on the street somebody walks.
- **Goods on the stands:** `goods.js`, real shapes in many colors: folded shirts, hats, sunglasses, shells, sea glass, jars.
- **Eight places to curl up** are in `beds.js`. His open guitar case is one of them; passers-by leave a dollar while she sleeps in it.

## Order of work

1. The stretch from 170 to 356 Commercial Street with Bradford Street behind it: 800 m, about 230 houses, Town Hall, Lopes Square and both churches. Houses made from the data, walkable.
2. The landmarks and the shop fronts by hand, against Street View.
3. The hill, the lift and the tower.
4. Pedicabs, people, the place for Jake Wildwood.
5. The fog, 1937 and Old Sharktooth. **Done January 1, 2027.**
6. Race Point Beach. **Done January 1, 2027.**
7. The West End with the floaters, then the East End.

It stays in `DRAFTS` until it is good enough to open.

## Sources

[Provincetown Independent on Martha Atkins](https://provincetownindependent.org/history/2025/11/12/martha-atkins-to-the-rescue/), [Boston Public Library on the cats](https://www.bpl.org/blogs/post/cats-and-conservation-in-the-commonwealth/), [Building Provincetown, the floaters](https://buildingprovincetown2020.org/category/long-point-floaters/), [timeline of the town](https://iamprovincetown.com/history/timeline.html), [Long Point](https://en.wikipedia.org/wiki/Long_Point_(Cape_Cod)), [the railroad](https://en.wikipedia.org/wiki/Provincetown_station), [the lift](https://www.enr.com/articles/50800-rare-inclined-elevator-nearly-complete-at-pilgrim-national-monument), [its opening](https://www.bostonglobe.com/2022/04/12/business/this-engineering-marvel-marks-new-high-provincetown/), [the monument](https://en.wikipedia.org/wiki/Pilgrim_Monument), [Race Point Beach](https://www.nps.gov/caco/planyourvisit/race-point-beach.htm), [the Life-Saving Station](https://www.nps.gov/places/old-harbor-life-saving-station.htm)
