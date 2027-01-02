# Level 3: Salt Cay

**Status: built.** Players get there through the portal in Level 2. `Play Level 3 (testing).bat` opens it directly on your own computer. While testing, press **N** to make the tide turn, so you don't have to wait for it.

A cat steps out of the portal onto Salt Cay in the Turks and Caicos Islands: a flat, dry, very bright little island, here at its true size: six kilometers from end to end, with every pond, road and house where the satellite picture shows it. Along the main street is the turquoise sea on one side and the old salt ponds on the other. Nobody rakes salt here any more. The donkeys, the cattle, the chickens and the cats stayed.

## The twist: the tide

The mountain made the cat go indoors. Here the ground itself comes and goes: **the sea goes out and uncovers things, and then it takes them back.**

| Phase | About | What the player notices |
|---|---|---|
| Low tide | 1½ min | A wide floor of wet sand. Rock pools, a sandbar, a way into the sea cave |
| Coming in | 50 s | The gulls call, and a bell buoy starts to ring |
| High tide | 50 s | A narrow beach. The road, the town, the dock and the ponds are the place to be |
| Going out | 40 s | New things lie buried in the sand that the sea has just left |

- **Cats do not do water.** A wave over the paws is annoying. A bigger one soaks the cat: she dashes up to dry sand all by herself and shakes. It costs a few seconds, and never any points.
- **Nobody gets stuck.** She gets home from the sandbar, the pools, the dock and the ponds, and the sea cave has a dry way out at the back.

## The letter

If Urs has told his story to the end (see [LEVEL2.md](LEVEL2.md)), a letter from him lies on the ground outside the old stone doorway. It says how Christmas at his sister's went. A marker leads to it until it has been read. After that it goes into the cat's pocket, and the envelope stays where it is, so it can be read again. What it says is at the top of `src/levels/beach/letter.js`. While testing, press **L** to make it arrive.

## The old man by the road

**Mr. Lightbourne** is ninety, thin, and has raked salt himself. He sits in the shade by Victoria Street, next to the Brown House, with an empty crate beside his chair. His brother used to sit there, until he moved to Grand Turk eleven years ago (see "The eleven years" in LEVELS.md). If the cat sits on it, he tells her **one short piece of the island's history**, two or three lines, and that is all for this visit. She has to go off and see something of the island before he thinks of the next one. There are seventeen, and the game remembers which ones she has heard. Hearing all of them is an achievement.

- Everything he says about the island is true and was checked. Where the sources disagree, he says "they say". What he says about himself is made up.
- His name is one of about fifteen family names that cover nearly everybody born on Salt Cay.
- What he says is in `src/levels/beach/tales.js`, separate from the code, so it is easy to change.

## What he would like to know

He gets about less than he used to, so when a story is over he asks the cat to look into something for him. She chooses one of three with W and S and a click, or "Not today". The place gets a gold mark with a red heart on both maps. When she sits with him again, he wants to hear about it, and that counts too. There are nine, all over the island, most of them where there was nothing to do before. Nobody has to ask him first: whoever comes past can do them as well. All nine are an achievement.

- **The gun on Little Bluff.** Something is living in the barrel.
- **The lookout on Taylor's Hill.** Sit in the whalers' pot until a whale jumps. The spout is announced, and the whale comes up where she is looking.
- **The windmill in the south**, by Pilchard Hole Salina. The wheel has rusted fast, and it takes the weight of a cat.
- **The fish hawk at North Bay.** A frigatebird makes it drop its fish. Three of them, before they touch the sand.
- **The brown cow** behind the ponds. She knows the way to a well that nobody else remembers, and carries the cat there. It is a slow ride, and the cow does the steering.
- **Whale House Bay.** A whole skeleton under six heaps of sand.
- **The canal** to the last pond in the north-east. Weed has blocked it. When the last piece is out, the sea comes in behind her, and she can race it to the pond.
- **The people before us.** Four pieces of a Lucayan bowl on the windward shore. She puts them together, and they stay there.
- **The south wells.** One of them answers when she meows into it.

The places are in `src/levels/beach/quests/`, one file each, and the words are in `src/levels/beach/tales.js`.

## The sea wall

In front of the Brown House two people sit on the edge of the wall and look out at the water. The cat can sit down next to them. One of them strokes her, and every now and then a big wave breaks against the wall and showers all three. Sitting there until that happens is an achievement. The two have no names, on purpose.

## Inside the two big houses

**The Brown House** is open upstairs and underneath. Outside stairs lead up. In the long hall a rug slides on the polished boards when she takes a run at it. In the bedroom she can crawl under the quilt of the four-poster and has to find her way out again. Under the house, between the old posts, a hen has left her eggs, and they stay cold unless somebody sits on them.

**The White House** has a living room, a bedroom and a dining room above the salt store, reached by the outside stair and the veranda. There is a window to sleep in, a piano nobody has tuned, a rocking chair that wants to be pushed at the right moment, and a sea chest with a heavy lid. The three rooms are built after a text and a few photographs; the bedroom and most of the furniture are made up.

**Pirates Hideaway** in the South District has its upstairs apartment open, up the green stair and past the screen door: dark boards, a sloping white ceiling with beams, a shelf of spice jars over the stove, a ceiling fan with a chain, and a door that is good for looking out of. It is a living room with a couch, a small kitchen and a dining table with a patchwork cloth. On one wall is a big painting of two cats, a brown one and a ginger one, on a white wall in a garden, and next to it a tall mirror in which the cat really sees herself. In the corner is a shelf with carved figures, which she reaches by way of a chair and the table. Behind the plank door on the left is a small bedroom, and a back door leads to a stair behind the house. After four photographs.

**The little store** stands behind the house next to Pirates Hideaway, beside the far lane, white boards with a blue door. The door is open. Inside are rows of cans and boxes on shelves at the back and on the right, a tall counter on the left, a refrigerator, and a teal doorway with strings of beads that leads to a back room. After two photographs. All the brands are invented, and so is the woman behind the counter.

In the yard a hen lives with five chicks in a hollow of the bush in front of the green stair. They are made after a photograph taken on that stair: she is buff with a black tail, and the chicks are a few weeks old, yellow with brown wings, and one of them is black. She takes them out to scratch along the house, now and then up the first three steps of the stair for a while, and runs back when a cat comes too fast, but a cat that crawls in and lies still is let in. In the shade under the steps the hermit crabs gather. The rooster and the black hen that go up to the screen door live there too.

**Moving day (surprise, no hint anywhere).** Out in the sun beside those steps lies a big shell with nobody in it, which the cat can push around like any other plaything. If she stands still there with the orb from Level 5, the hermit crabs come out and sit round its light. When she then rolls the shell over to them, they line up behind it by size, and one after the other each moves into the shell that the one in front of it has just left, the way these crabs really do it. The smallest shell is left over. 4 points, once (`shells.js`).

**The island in thread (surprise, no hint anywhere).** In the open house with the sewing machine, in the South District, the thread from Level 4 (T) does something of its own: the ball rolls to the machine, hops up where the spool goes, and the thread runs through the needle. Under it lies a blue cloth. When the cat works the treadle, the outline of Salt Cay is sewn on it stitch by stitch, from the same line as the land (`COAST` in `truth.js`). The finished cloth hangs itself up beside the window and is still there on every later visit. T again, or leaving the house, ends it, and the stitches so far are kept until the level is left. 4 points, once (`stitch.js`).

Behind the house is the pool, in a garden with palms, bougainvillea and a white fence: a round deep part, a second one, and a shallow one for children toward the lane, with a wooden deck at the far end, three loungers and an umbrella. A path of flat stones leads there from the back stair. A cat who runs into the water paddles to the nearest edge, climbs out and shakes herself. An air mattress and a beach ball float on it. She can jump onto the mattress from the edge, paddle with one paw and get to the other side dry, while her buddies run round the pool and wait for her there. The ball glides across the water when she bats it, and rolls on the stones. She can drink anywhere along the edge.

**The school** stands in its yard on the sea side of the street, just north of Dunscombe Point: a long white house with a red roof, with a white wall and a gate along the road. The double door is open, and because of the holidays nobody is there. In the classroom are nine small desks, a blackboard with a step in front of it, a map of the island, the alphabet, a table with shells, drawings of the children, and chains of colored paper for Christmas. The second room is a little library with a round table, a rug with cushions and a box of toys. On the floor of that room somebody has been putting sea glass around the frame of a drawing, and a few pieces are still missing: a cat can push them over. In the yard lives a black cow with a white star on her forehead. When she hears that somebody is inside, she comes to the door and looks in. The place, the size, the roof, the wall and the gate are as on the satellite pictures, and the rooms, the work with the glass and the cow are after photographs, see below.

**The open houses.** Nearly every door on the island is shut and stays shut. A few stand ajar, and there a cat can go in. Nobody is at home. One is in Balfour Town, the white house with teal shutters across the road from the Coral Reef Bar & Grill, and somebody who goes fishing lives there: a kitchen with a table where a net is being mended, rods and a raincoat by the door, a net on the wall, and a bedroom with a chest below the window. On a small table stands a radio. Whoever turns the dial far enough finds Jingle Bells, played the way music is played here, with a scraped saw. A driftwood stick with sea glass hangs in the window of the bedroom. When she bats it, five patches of colored light run over the floor and want to be caught. A hermit crab lives in the cap of a bottle, because no shell was to be had, and on the shelf lies an empty one. Another is in the South District, the white house with lilac shutters not far from the hat maker, and somebody who sews lives there: one long room with a sewing machine under the window, a table with a pattern on it, shelves full of cloth, and behind them a bed with a patchwork quilt and a small kitchen. On a stand hangs the national costume, a white dress with colored bands. When she bats the hem in time, the skirt swings out all the way round. A spool of thread can be batted off the bench and rolls through the room until all of its thread lies on the floor. And with both front paws on the treadle of the machine she sews a band to its end, if she steps down each time the near side comes up. The third is north of the airport, where the road ends in a loop, a white house with teal shutters behind a garden wall: one big room with a kitchen along the back wall, a table with a checked oilcloth, a couch, a game of dominoes that is not finished, and a casuarina branch in a red bucket with colored balls on it. The telephone rings when she comes in. She knocks the receiver off, somebody speaks who only finds nobody there, and when she puts it back the call is over. The tap drips: when she has caught five drops from the edge of the sink she shuts it. And a hen has come in after spilled corn. She walks ahead of a cat who walks, to the door and out through the gate to the two others on the road; when somebody runs at her she stays where she is.

**The Coral Reef Bar & Grill** stands at the foot of the long breakwater on North Side, after two photographs: a house where people order at a window, a high porch on posts with a purple panel toward the sea, a lower one of concrete beside it with an orange awning, and two kayaks on the beach. A cat orders like everybody else, from the bench below the window. She can sit beside a guest and beg, but only the moment in which the guest looks down counts. Another guest has lost a room key between the boards of the floor: under the porch, where only a cat fits, there is the key, and four other things that have dropped through over the years. The blue rail goes all the way round. She stays on it by herself as long as she does not turn off, and at a corner she waits a moment. By way of a crate and the water tank she gets onto the roof, and the fox pup and Kevin come along.

**Salt Cay Divers** is the shop right beside it, to the right of it as one looks from the beach, after photographs: pale yellow boards, blue frames, a low sloping roof, and a banner on the wall away from the bar, with picnic tables on the sand in front. It is open toward the ocean. Inside, the tanks stand in rows, and a wetsuit and a vest hang on a dark wooden wall. On the bench by the door sits the man who runs it. He would love to take the cat out on his boat for a dive, but he has nothing that lets a cat breathe under water. So he scratches her ears instead, and after that he has something else to tell every time she sits down beside him. A tank rings when she taps it, a mouthpiece hisses, there is a mask to look through, and a towel in the sun to sleep on.

**Willy's Place** is a little bar under the casuarinas on the shore, just south of the Brown House, after photographs: a counter all the way round, flaps of corrugated iron held up by sloping posts, a string of lights, and green boards inside. One man stands behind the counter, two guests sit at it, and a third looks at the sea from a row of beach chairs. The man in the blue shirt at the counter has had a few. He calls her over once, and from the free stool beside him she can hear how he got lost one night, as often as she likes. That is the one remark about the ring in the brush that there is, wished for by Justin: it says neither where it is nor what it was (`tipsy.js`, note `wil_rain`, no points, so a finished Willy's Place is not opened again). A cat can walk once round on the counter between the glasses, turn on a stool, and lie on a lap with a view of the sea.

## Further out

It is a big island. From the Brown House to the White House is almost a kilometer, to the airport one and a half, to either end three and a half. Golf carts and foals make it shorter, and the map takes her straight to places she knows: North East Point, Balfour Town and the south end from the beginning, and Taylor's Hill, Little Bluff, the airport, the watering hole and Pirates Hideaway once she has found her own way there. Donkeys always wait there, a foal among them (`src/levels/beach/stops.js`). Nothing far away is needed to open the portal.

- **The Salt Raker House**, a small ruin on the main street with its name painted by the door. She can climb the leaning timber, walk along what is left of the roof, sit on the gable, and find out that the tub of the old washing machine is exactly her size.
- **The power station** in the south, with a warm engine to lie on and a patch of light to chase.
- **The airport**, with an open suitcase, a check-in counter that is much too tidy, a scale, and a small plane whose pilot has a free seat for one round over the island.
- **The flamingos** stand in the shallow bay at the far south end and walk in and out with the tide. Whoever runs sees them fly. Whoever creeps up and sits still on one of the flat rocks has them feeding all around her, and that is an achievement.
- **The lookout** on Taylor's Hill, where the whalers kept watch. An old iron pot stands up there. From inside it she sees far out, and a whale comes up before long.
- **The lost foal** cries beside the track below the hill. Its mother is a long way off. It follows, it can be ridden, and the mother answers from the direction where she is.
- **The kite** flies over Long Bay, and its tail comes down to the sand now and then.
- **The rocky shore.** Most of the east and south coast ends in a shelf of gray coral rock, as high as a person and hollow underneath, with deep water in front. A cat that falls in swims along and leaps back up.
- **The blowhole** in the rocks at North East Point breathes in before it blows. A coconut goes up quite high. So does a cat.
- **Every place on the map** counts once. There are twenty-four, and all of them are an achievement.

## On the way

Smaller things that belong to life on these islands, in places where there was nothing before.

- **Five conch horns** stand on posts by the sea, far from the houses. The cat turns the shell with A and D until the wind blows into its cut tip and it sounds. All five are an achievement.
- **Three stumps** stand on the flat ground behind Balfour Town, with a ball and lines at 5, 10 and 15 meters. She aims with A and D and bats. Hitting them from the farthest line is an achievement.
- **Dominoes and a drum.** On a table in Balfour Town somebody has stood a whole set of dominoes on end, but the row stops at a gap: the double six is missing. It has fallen into the drum on the stage by the pond, and comes out if she drums. Back in the row it brings down all twenty-eight, and that is an achievement.
- **The stage by the pond** (`isle/band.js`). A man with a carpenter's saw and one with a concertina sit there, and the drum between them is free. She keeps the time: a ring closes on the drum with every beat, and they play one of the island's three tunes to it, bar by bar on the clock of the sound. A click beside the beat does no harm, clicking fast does not count, and after eight in time they go round once more with everything they have. The first tune has the reward, the others are for fun. When the music of the level plays and she is near, it is these two who play it. They are heard even if the music is switched off
- **The hat maker** sits under an old sail in the South District and plaits. Whoever catches the strip of straw five times when it hangs still gets a small straw hat. She has no name.
- **Empty shells** lie in a heap on the beach south of the power station. One of the loose ones rattles. A pink pearl rolls out of it and down to the sea, and she has to catch it. The sea gives it back with a later wave. It is an achievement too.
- **Somebody's catch**: a bucket of small striped fish at the end of a track. A paw has to come down just before one swims past.
- **A small sloop**, carved by hand, lies on the round pond by the road to Little Bluff. She pushes it off, and the wind takes it across in about 47 seconds. It pays most to be on the other bank first, with dry paws.
- **Salt on a rope.** Crystals grow on a rope that hangs in the brine. She bats the big lump until it comes off. With the crystal, M calls the nearest donkey: they like salt.
- **The old truck** stands beside the road from the airport to Taylor's Hill and has not gone anywhere for thirty years. Hens live in it, and the rubber horn by the wheel still works.
- **The red caps.** A patch of Turk's head cactus grows beside the pond on the road to Taylor's Hill. Five are in flower, and a hummingbird goes from one to the next, always in the same order.
- **Left behind by the tide.** On the spit of sand in the south lies a pool with five small fish in it. She digs three heaps of sand out of the runnel, and the pool runs into the sea with the fish.

Mr. Lightbourne has something to say about four of these, and about the anole, once she has been there. The code is in `src/levels/beach/isle/`, one file each, and the hat is `src/entities/strawhat.js`.

## Two quests

Both stand in the quest list, and the map shows circles to search in, never the exact spot. What has been done is kept.

**A lost chick.** By the parked golf cart near the Brown House a black and pale chick sits in an empty crate and cries. A cat that comes slowly and lies down next to it wins it over. After that it rides on her back, through jumps, rides, fast travel and doors. If the lizard or somebody else already has that seat, it takes the next one, over her hips or on her head. If it cannot keep up it waits, and the map shows where. Somewhere in Balfour Town is its mother. Several hens there could be, and looking closely tells which: one of them does not peck but walks up and down and calls, and her chicks have the same down as this one. A wrong hen chases it off, nobody gets hurt, and it climbs back on. With the right one it stays, and it is still there the next time. That is an achievement.

**Groceries from Grand Turk.** A man sits next to the airport terminal with two empty boxes. The door of the plane was not shut, and what he had bought fell out over the island. He ties an old flour sack with two pockets on the cat's back, and she looks for nine things:

**Easy to see.** What is small and has to be found has a soft light around it (`glow.js`): the groceries, the grasshoppers and the silver key anole. It never gets smaller on the screen than a certain size, and close by only a rim of it is left. The groceries never come down on a roof or inside a house, and a test checks that every one of them can be reached.

- a tin of corned beef in a yard north of the airport, on the open sand in front of a black water tank. The oil drum next to the tank has a dent from it
- a tin of milk powder that the waves roll up and down the beach at North Bay
- a bag of sugar behind the windward beach. It has burst, and the hermit crabs were there first
- a box of tea in a ring of prickly pears. Whoever runs gets thorns
- a bag of rice on the bank of the salina, which has to be turned over
- a tin of pigeon peas that rolls away down the path when she touches it
- a box of crackers that a donkey has found as well. It has to put the box down first
- a tin of beans in a small crater of its own, to dig out
- a loaf of bread on the south cliff, with a gull and three turnstones. One has its head in the wrapper

She can bring them one by one or all at once, and he puts them into the box. For the last one there is the luggage tag to keep, and an achievement. The bag is only on her back as long as the quest lasts. The labels are made up.

The code is in `src/levels/beach/quests/`: `chick.js`, `groceries.js` with the man, `finds.js` with the nine places, `things.js` with what lies there. The bag is `src/entities/saddlebag.js`.

## Longer things to do

Most of what there is to play with takes a minute. These take longer, and use the empty parts of the island. Every one has a beginning, a next step at any time in the quest list and on both maps, and an end with thanks or something to keep. Any of them can be left at any time. The code is in `src/levels/beach/wide/`, one file each.

**Four strings.** Beside the chair of Mr. Lightbourne stands a pole of driftwood with four empty strings on a branch. If the cat has dug up a queen conch, a sea bean, the neck of a bottle or a sand dollar on a beach, he wants to see it, says something about it and ties it on. His father had the same four beside the door. With all of them the wind knocks them together, in gusts, and one can hear it from his chair. They stay hers: the pause menu says from then on where they are. Afterwards she can bat them.

**The sail cart.** Beside the power station, where the track along the shore begins, stands a cart with a sail that the children of the school have built, and a sign: "Take it for a sail. Bring it back." She pulls the sail up with a few clicks, and the wind does the rest. A and D steer, S slows down. Cans hang from sticks on both sides of the track, and each row of them rings a few notes when she bats them all. There are planks laid over logs to jump, and places where a gust blows sand across the track and pushes the cart toward the sea. The sand beside the track is soft and slows it down. Animals step aside, and the cart waits for them. Whoever goes with her rides along, a big one in the box at the back and a small one beside the mast. After a kilometer and a half there is a board with the painted hands of everybody who has been there. She adds a paw, turns the cart round and sails it back, and from then on it has a flag. If she leaves it somewhere, it is back where it belongs once she is far away.

**Donkeys on the runway.** When she comes near the airport and the plane is in the air, it cannot land: two brown donkeys, a cow with her calf and an old gray donkey stand on the runway. The man in the red fire truck blows the horn, and calls the cat. The animals belong at an old bathtub under the trees, halfway down the runway, where a yellow rag hangs on a pole. She opens the tap there, and then she brings all of them, each kind in its own way: the brown ones run ahead of anybody who runs behind them, the cow walks on when she is meowed at, and the old one follows whoever has said hello to him. In the meantime the plane goes round and comes by low over the runway. When it is free, she sits on the hood of the fire truck, may push the button for the siren, and watches the plane land. The pilot thanks her, too. It takes four or five minutes. She can go away in the middle of it: the plane lands, and what is done stays done. From then on the animals are at the tub, and no donkey stands on the runway any more. It waits while she flies with the plane, talks to the man with the boxes, or carries something for him.

**The spyglass from the lookout.** Beside the iron pots on Taylor's Hill stands an old painted board. The spyglass that belongs up here lies in a stone box, and three low walls on three hills show where the box is. In front of each wall stands a white post, and far behind it a red beacon. She walks along the top of the wall until the post is exactly in front of the beacon, and every time she gets a line on both of her maps. The box is where the three lines cross, on the sand beside the big salt pond in the north. She pushes the stone aside, takes the spyglass back to the lookout, and puts it on the two forked sticks there. Through it she sees the whales up close, and it stays there for good. The walls can be done in any order. Whoever comes across the box first can open it right away. It takes about four minutes on foot, less on a baby donkey (`wide/marks.js`, the numbers in `wide/lines.js`).

**The long round.** At the north corner of the big salt pond, where the track behind it begins, stand two poles with flags, and a board beside them. Three baby donkeys live there with their mothers: Pepper, Ginger and Biscuit. One carries her, and the other two run against her, as soon as she rides through the start. It goes down the track, through the scrub in the empty middle of the island, over a low rise and back along the pond, nearly two kilometers with thirteen gates and nine logs to jump. The next gate has the arrow, and the way is on both of her maps. The other two know the way and jump well. The lead changes a few times, a clean ride wins, and a log that she runs into instead of jumping costs the place. When she has lost a few times they are a little slower. One of the gates stands in the shallow water of the pond. She can get off at any time: her donkey waits where it is, the others run on, and she can finish without them. Only when she goes far away from the flags, or stays off for four minutes, is the race over. Whoever comes back through the start gets the blue ribbon from the board, whatever the place, and her time is written on the slate. A round takes about a minute and a half. She may ride any baby donkey of the island, not only these. The donkeycorn may run as well, it has its own line on the slate, but there is no ribbon for that (`wide/round.js`, the numbers in `wide/course.js`). The start is not at the old well, because where that is has to be found out.

## The map

A small round map lies in the corner of the screen, only on this level. It turns with the camera, and it can be switched off in the settings.

**B** opens the big one, and the game stands still meanwhile. It shows where she is, with the names of the places. Drag it to move it, scroll to look closer. A gold dot is a place where she has been, a white one a place where she has not. A donkey's head is a place it can take her to: click it, or pick the place from the list beside it. A gold dot with a red heart, or a gold circle to search in, belongs to a quest.

**A click anywhere else sets a destination**, on free ground or on the name of a place. From then on it is the goal: a violet pin on both maps, with a dashed line from the cat to it on the big one, and a mark with the distance while playing. It goes before the quest she follows. It goes away when she gets there, with a click on the pin, or when she follows a quest instead. A click into the sea takes the nearest shore. It is kept until the next visit (`aim.js`).

## Quests

**Q** opens the list, in this level and in all the others. It has two halves, what is still to do and what is completed, and besides the quests it holds everything there is to play with. A quest says who has asked, what it is about and what to do next. One thing at a time can be followed: then it is marked on the ground and on both maps, and a line under the small map says what comes next. The quests here are the things Mr. Lightbourne would like to know, and what she has begun by herself: the foal without its mother, the double six, the shy lizard, the five conch horns and the glass window. None of them can fail, and none has to be done.

The list is `src/core/log.js`, its page `src/core/questpage.js`, and the ones she comes across by herself are in `quests/own.js`.

## Taking a picture

**P** stops the game, in every level, and hides everything that is written on the screen. The camera can go anywhere near the cat, Space gives her another pose, and a click saves the picture with a white edge and the name of the place, like a postcard (`src/core/snap.js`).

## The Photo setting

High, Medium and Low look the way the other two levels do. **Photo**, in the same list in the pause menu, is made for fast computers and only exists here: real ground, stone, wood and leaf textures, light that was calculated beforehand and bounces off walls and ceilings, softer shadows, and realistic people. A fast graphics chip gets it by itself (`src/core/fast.js`), anybody can choose it or leave it, and if it runs too slowly it makes itself lighter. The people load after the level has started. If something does not load, the ordinary version stays.

The code is in `src/photo/`, the files are in `public/photo/`. After moving a building or a wall the light has to be calculated again, see [tools/README.md](tools/README.md).

## Getting around

- **Golf carts** drive along Victoria Street with people in them, and stop. The cat can hop on and be driven to the other end of the town.
- **Baby donkeys** can be ridden, and they go where she wants, more than twice as fast as she can run. They live beside their mothers, along the roads and tracks. After a photograph they have long matted hair, reddish on the forehead and the cheeks, and cream-colored wool in their ears. The grown ones do not carry anybody and shrug her off.
- **Where they are.** Baby donkeys are small dots on the round map in the corner, but not on the big one.
- **The flight.** From the seat beside the pilot the island is drawn another way: one picture of all of it over its true heights, small pictures for bushes and trees, and a sea of its own (`air/`). Nothing is loaded on the way, so the turns stay smooth. Humpback whales swim along the edge of the bank.

## The silver key anole

Beside the path up Little Bluff lies a big flat stone with a crack under it, and prickly pears grow around. On the stone an old male **silver key anole** (*Anolis scriptus*) keeps watch: slender, with a long head, dark bars across his back and a tail much longer than his body. He says who he is the way anoles do, with two quick bobs, and then he opens an orange throat fan and bobs again. When a cat runs or comes too close he turns dark brown and slips into the crack.

Anoles live on insects, and grasshoppers sit on the cactus, where he will not go while she is about. She bats one down, carries it to the stone, puts it down and keeps away while he eats. The second time she may stay nearer, and the third time she can sit beside him. After that he climbs onto her back and comes with her for good, and that is an achievement.

From then on he is a buddy like the fox pup. He rides on her back through every level, through jumps, rides and naps. Where it is warm he climbs down when she rests, lies in the sun next to her, and comes running when she walks on. Where it is cold he stays up there and turns dark, as anoles do, and by the stove in the hut he turns light again. Press M and he opens his throat fan. On the pause screen he can be sent home, and then he sits on his stone again.

### He climbs (`src/levels/climb.js`)

What only he can do. *(Wish: "Lizard needs more cool interactions to make it worth using.")* While she stands still in front of a wall with him on her back, **Click: Let the lizard climb** appears. From then on the keys move him, and she sits at the bottom and watches. W A S D or the arrows, Shift runs, C creeps, a click jumps at a fly, M opens the fan, and Space calls him back. She can walk on at once, and he runs back the way he came. Walking him down to the ground ends it as well.

- **Where.** On the farm, on Salt Cay, and in the Alps only inside the hut, because lizards do not move in the cold. Nothing has to be laid out for him: he walks on what is really drawn (`core/walls.js`), round corners and across roofs. Small things in the way he goes around. At the eaves he leaps up onto the roof by himself, so that nobody ends up in the dark behind the thatch, and from there he does not go round its edge to the underside. Gaps between boards are closed to him, and so are windows with glass in them. He goes no further than 17 m from her.
- **Flies.** Four of them sit around the place where he begins. Whoever runs at them sees them fly off; near enough, a click is a jump. After the last one there are none for 15 minutes. Each of the four pays one point, the first time in a level.
- **Other lizards**, on Salt Cay only (`beach/rivals.js`). Every wall belongs to an old male, who lets nobody past. Opening the fan twice with M settles it: he makes himself flat and runs off. 2 points for each of the first three walls. On one visit he does not come back to a wall he has given up.
- **Finds that are out of reach for a cat.** No hint, marker or achievement. On the farm the old lady's silver thimble, in the gable that looks at the yard (`farm/thimble.js`); she knows it again the next time the cat is on her lap. In the hut Urs's whistle, under the roof (`alps/whistle.js`), and he has two lines about it. On Salt Cay three pieces of sea glass in old walls, `STUCK` in `rivals.js`: blue, red and aqua, which helps with the glass window. Each can be found once.
- **In a new level:** `new Climb(level, { where, area, finds, guest })` in the list of toys. The head of the file says what these are.

## Three bigger games

**Sea glass.** Older tides have left pieces on every beach, here and there, and by far the most on the beach below the school. Those stay where they are. Besides that, every wave leaves a few pieces in the wet sand. Running over one is enough, and it counts at once. The next wave may take back what she has not reached, but never what she has. Every sixth wave is a big one, and it can be heard coming. White, brown and green are common, aqua less so. Blue is rare and red very rare. The longer a color has not come, the more likely it gets. The first blue piece goes home with her. All six colors in one visit is an achievement.

**The window.** What she finds does not just lie there. Beside the old man stands an old window with the sun behind it, and the glass goes onto its panes, piece by piece, the way people make them there: whole, frosted, rounded pieces laid close together. In the end it is a picture of **a donkey by the sea**. It takes about forty finds, it is remembered from one visit to the next, and "Give everything back" in the pause menu empties it. Finishing it is an achievement.

**Hermit crabs.** Fourteen of them live round a split coconut in the shade behind the beach. The first one she bats starts a clock: ten in 25 seconds. A crab in its shell does not count, and they all go in when a cat comes running. Ten in time is an achievement.

**The salt ponds.** The low stone walls between the ponds are a network of paths that a cat can walk. There are junctions, dead ends, gaps to jump, planks over the channel, and places where the wall has slid into the water, so she has to find another way. One wet paw and the walk starts again. The longer she stays dry, the more each junction pays, and crossing from the road to the far bank pays extra and is an achievement. Two great egrets, a snowy egret, a reddish egret and a great blue heron fish there. Creep up on them and they let the cat come close. Walk, and they step aside. Run or splash, and they fly to another wall. The snowy egret sometimes drops its fish.

## Out in the empty country

Between the town, the airport and the two ends of the island there was a lot of land with nothing to do on it: 36 percent of it lay more than 250 meters from anything. Now it is 9 percent. What has been added lives there or was left there by the sea. None of it has a sign, and it can be seen or heard from a distance: a bird in the air, a cloud of dust, an orange tree, a flag on a pole.

- **A plover on the sand** (two places). It runs off and lets one wing hang, to lead the cat away from its eggs. Far enough off it can fly after all. The three eggs lie where it started. If she then lies still a little way off, it comes home. The next time she comes by they have hatched.
- **Least terns** (two places). They nest on the bare ground and come down on whoever is too near. She can bat at them, and one of them loses a feather. When she keeps still they settle, and one brings a fish.
- **Ten small turtles** on the beach in the north-east. They come out of the sand and crawl to the sea, and ghost crabs are after them. A crab lets go when the cat comes close. All ten without a nip are an achievement. A crab only holds them up: every one of them gets to the water.
- **Side by side.** A spotted eagle ray glides along under the rocks of the bay in the far south, on the windward side. She chirps at it, and it swims off along the rocks, now slowly, now fast. Whoever is still beside it at the other end sees it jump right out of the water, twice. It needs water: at low tide the bay is empty, and while the two of them are on their way the tide waits. If she stops it waits for her, and goes on from there.
- **Behind the cows.** The white egrets walk with the cattle because the hooves stir up grasshoppers. So can a cat, if she pounces before the bird gets there. After six, one of the egrets changes sides and walks along beside her for a while, picking up what *she* stirs up. The herd moves with her across the island, so this can happen anywhere (`open/heels.js`).
- **A barrel with a flag** (two places), washed up. She stands on it and leans forward and back to roll it along the beach. There are marks at 6, 14 and 24 meters.
- **Land crabs** (two places) in holes beside the ponds. A leaf sticks out of a hole and somebody pulls at the other end. Click when it comes loose. Pulling at the wrong moment loses it.
- **The dry tree** (three places) with orange butterflies round it. On its lowest branch hang twelve dead leaves, and one of them is a butterfly that looks like a leaf. It opens its wings a crack now and then.
- **A dust bath** (three places). A donkey rolls in the dust, and the cloud can be seen from far off. When it has finished it is her turn: she rocks from side to side with A and D, in time, until she goes right round.

**Company on the way.** While she is moving through empty country something comes to her now and then, about every one and a half to two minutes of galloping there, and never the same thing twice in a row: two wild donkeys that race her foal, a flock of laughing gulls to run through, pelicans that fly along beside her, yellow butterflies, or a float that the wind rolls over the ground. Each begins out of sight and ends by itself. Nothing comes while she is busy or something is written on the screen.

**Cattle and wells.** She can go nose to nose with a calf, as on the farm. She can drink from the wells, and the brown cow drinks when she has carried her there.

The code is in `src/levels/beach/open/`, one file each. The two small birds are `src/entities/nestbirds.js`. All of it sleeps when she is far away. It is made behind the loading screen, and the first picture shows every material once (`src/levels/beach/ahead.js`): one that the graphics card does not know yet would stop everything for a tenth of a second or more, just when she gallops up to it.

## Adrift

What the sea around the island has to give, built on 2027-01-02. It is for every cat, also for one without an air bubble. Nothing has a mark, a quest or an achievement, and no remark anywhere points to it. The code is in `src/levels/beach/adrift/`, one file each, and `index.js` puts them together (`adrift(level)`, one call in `beach/index.js`).

- **A paddleboard** (`board.js`) lies at the water's edge of the harbor beach and moves with the tide. She hops on and paddles with her front paws, W, A, S and D, Shift for faster. Space gets off: onto the nearest dry spot within about three meters, otherwise it says that there is only water, and Space again jumps in all the same. It goes as far as the reef in the north, the salt dock in the west and the north-eastern end of the beach, and then the current is too strong. Left somewhere, it is back at the beach once she is far away.
- **A glass float** (`float.js`) is adrift behind the breakwater, and only the board gets her there. The first time it bobs away from her paw. `float` in her pockets. *What it does:* in the Alps it gathers the sun and melts the ice in a wooden channel, see [LEVEL2.md](LEVEL2.md).
- **A bath sponge** (`washed.js`) lies on the sand in the west that is dry only at low tide. `sponge` in her pockets. *What it does:* at the Christmas market it wipes the soot off an old chest, see [LEVEL4.md](LEVEL4.md).
- **The old rope** comes from the quest with the turtle under water ([LEVEL5.md](LEVEL5.md)). `rope` in her pockets. Who freed the turtle before there was a use for it (note `kn`) gets it on arriving at the island. *What it does:* on the farm the sheepdog pulls at the other end (`src/levels/farm/tug.js`): he pulls hard for a moment and then takes a breath. While he pulls she keeps still, and while he breathes she walks backwards. Winning gives 6 points once and 2 for the next two times. When he wins, she slides over the grass on her belly. It can be left at any moment, and he goes back to sleep.
- **A raft of weed** (`weed.js`) floats out in front of the harbor. If the board lies still beside it for a while, a very young green turtle comes out and swims round her (note `ad_weed`).
- **A bottle** (`washed.js`) with a letter lies in a line of dry weed in the far west of the beach. Nilda, who is nine and lives on Sal, asks for it to go back into the sea. At low tide the sea is too far away for that, and it says so. If the cat does it, it drifts out and is gone for good (note `ad_post`).

Each of the three things is used in another way and can be used only where it makes sense by itself: there the label says what she could do with it. Without the thing there is no label, only the place. What she has done there stays done.

*True:* rafts of sargassum reach these islands, and very young green turtles live in them. Bottles with letters are found on the beaches of the Turks and Caicos that lie open to the ocean. Glass floats have held up fishing nets since the middle of the 19th century, and old ones often have sea water in them. Sal has a salt lake in the crater of an old volcano, Pedra de Lume. *Invented:* Nilda and her letter, and that a glass float came as far as Salt Cay; some cross the Atlantic, but none is known from here. The sources are at the end.

## What Kevin digs up

Only for somebody who comes back from the Christmas market with Kevin. When she comes near the dune between the beach and the ruined stone doorway he stops, smells the air, runs ahead and barks until she follows. He digs, hits something hard, and then the dune gives way: a hollow that she can walk down into, with a leaning, broken ring of dark stones in it. Touched, it answers once with everything it has (15 points), and later one sign at a time. The place stays open for good, with or without him.

Nobody says what it is, there is no mark, no entry and no achievement. Mr. Lightbourne has one line about the hole. It is one of the signs that the portals are older than the cat's journey, like the hidden ring and what lies in the caverns of the small world.

The code is in `src/levels/beach/dug/`: `dug.js` is the place, `kevin.js` what he does (it goes through `levels/visits.js`), `pit.js` the hollow in the ground, `stone.js` the ring, `grains.js` the sand that flies and rises, `sound.js` what is heard, `place.js` where it lies. It is only loaded for players who have Kevin or the note `dug`. Notes: `dug` (open), `dugring` (the first answer), `r_dug` (his line).

## The ring in the brush
A secret, in `src/levels/beach/corn/`. Nothing in the game may mention it before she has found it: no label, no mark, no quest, no remark. All there is is a steady low thrum that begins 300 m away and gets louder on the way there (`sound.js`), and in the list of achievements an entry that reads `???`.
- `place.js` has the spot, the small clearing it stands in, and the low bushes along its edge. The workers read it too, so there is no three.js in there.
- `gate.js` draws the ring. It is 1.2 m high and opens wider for somebody bigger. A few specks of color rise above the bushes, and from some twenty metres away they are what one sees of it. When the cat stands behind it as the camera sees her, it turns almost clear. `shine.js` puts its light on the leaves of the bushes beside it: the same leaves once more, with only what the ring adds to them. From more than some fifteen metres away there is nothing of that.
- `white.js` is the other side. It lies high above the ring in the same scene. While she is in there the island stands still: a few functions of the level are replaced, and put back when she leaves.
- `model.js` makes the donkeycorn out of the foal: coat, horn, mane, tail, and how it runs when it is fast. `run.js` is how it gets about, `trail.js` the faint band of color behind it, `mark.js` its mark on the maps.
- **On water** it leaves a wake in the colors of the rainbow as well (`src/levels/corn/wash.js`, for every level): a strip along the way it has run, which spreads like the wake of a boat, with foam that stays where it was made, and is gone after six seconds. It is there on Salt Cay, sea and ponds, on the river and the pond of the farm, and on the lakes of the small planet. A runner says with `open(x, z)` where the water has waves, and with `fix` and `now` how a place on ground that turns away is kept (only the planet needs that, and there the strip has to be drawn after the water, `renderOrder` 4). At the shore it thins out with the depth, and nothing of it is drawn over land or after a leap. On Low it has fewer pieces and simpler foam, and lies a little further above the water, because the sea there is coarser. The ice in the Alps has its splinters instead.
- `index.js` holds it all together. The donkeycorn trusts her when she sits still or comes slowly. After it has followed her out it stays where she leaves it, and whenever she comes back to the island it waits beside her (`meet`; `catexplorer_corn` in the browser). Fast travel brings it along from wherever it is, and if she was riding she still is (`along`), and only from then on it is on the maps. When the sea comes in round it, it walks to dry land by itself. A place from an earlier visit that is no good any more, in the sea or under somebody's roof, becomes the nearest good one. Donkeys and cows stop in front of it, and step aside when it comes running. If Kevin is along he comes out of the ring a moment after her, see *The unicorn hat* in LEVEL4.md.
- **In the other levels** (`src/levels/corn/`): whoever has brought it out onto the island finds it beside her at the start of the farm, in the Alps, at the Christmas market and on the small planet of Level 5 as well. There it stays where she leaves it until she goes, and nothing about that is kept: where it stands on Salt Cay is only read, never written. `has.js` asks whether it goes with her, and for everybody else nothing more than that is loaded. `away.js` is the donkeycorn as a guest: standing, being ridden, getting off (out on the water it brings her to the nearest bank first), its song, and what the others bump into. `glow.js` is the faint band of color that stands over it when she is more than some twenty metres away. `run.js` is how it gets about, in every level; `beach/corn/run.js` only has the rules of the island.
  Each level has a small file `corn.js` with a runner that says how high the water stands (`water`), where the level ends for it (`within`, `past`), where it does not go (`shuns`), how fast it may be (`easy`, `full`, `limit`), how high a wall it takes (`hurdle`), and who else is about (`beasts`), and one line in its `build()`: `await bring(this, () => import('./corn.js'))`.
  - The farm: 38 m/s at the most, and a canter in the yard. It hops over the dry stone walls and runs on the river and the pond. It stays 4 m away from the edge of the cliffs, 16 m from the puffins and 8 m from the middle of the stone circle. Sheep run from it.
  - The Alps: 34 m/s on open snow, 5 in the deep powder, and the ice carries it without slipping, with bright splinters behind it. It doesn't go up the Tooth or steep crags, nor onto the hut's terrace, nor into the old wood, the ring of ice, the fox's den or any of the hollows of loose snow. In a storm it goes at a walk and doesn't leap, and she gets just as cold up there and loses points as she would on foot. When she can't hold on any longer she falls off, and Urs finds her as usual. If she leaves it alone in a storm, or crawls in somewhere beside it, it lies down until the storm is over. Where it lies the band of color is faint then.
  - The Christmas market: it walks and trots (3.9 m/s, 5.6 with Shift, slower behind people), and Space is a small hop. The lanes are too narrow and the garlands too low for more. It goes round everybody, under no roof, behind no counter and into no gap that is too narrow for it, and it stays away from the arch under the tower, the merry-go-round, the hut with the honey, the two who sleep, and the table with the dog. Where she gets off it stays, unless it is in the way there: if people could no longer get past, or if it stands in the sled's lane or right in front of a stall, it goes a few steps to the nearest place where it bothers nobody (`leaves`, `bad` and `find` in `market/corn.js`, on the visitors' own map). It also steps aside when it stands between the camera and what she is playing with, and it leaves the children's snow when their game begins. The visitors see it as somebody who takes up room (`near` in `visitors.js`), look at it for a while when it is close by, and say nothing about it. Its hooves ring on the stones and leave prints in the snow. The band of color is brighter here and begins at 9 m, because of all the lamps and huts
  - The small planet: 34 m/s, and 14 near the animals that live there; they make way for it as for any rider. While she rides it needs no frame of its own, because the ball rolls under both of them. When she has got off, its place on the ball is kept (`on`, `way` in `planet/corn.js`). It runs on the lakes and on the salt, but doesn't go near the way into the mountain or up to the flat stone at the top. If she comes with the shuttle, it already stands there and waits. The band of color is higher here, and F shows where it is, because the horizon is so close. It leaves hoof prints in the moss like the large animals do, but riding it doesn't count for "Around the world". If one of the large animals stands beside it, the one she looks at is the one she can get on.

## Places to curl up

Sixteen places all over the island. Eight have been there for a long time and have toys of their own (the hammock, a lap at Willy's Place, the open suitcase): they only count what she does there. Eight are new, among them the sail in the blue boat, the nets on the dock and the needles under the big tree at the south wells. Two points for each and four for the last one. The list on the quest page names the ones she knows and says roughly where the others are. The code is in `src/levels/naps.js` (the quest, how she lies down, and shapes such as a hollow or a blanket) and in `beach/beds.js` (the places).

## What there is to play with

| Thing | When | What the cat does |
|---|---|---|
| Sea glass, the window, the hermit crabs | Always | See above |
| The old man by the road | Always | See above |
| The salt ponds, egrets and herons | Always | See above. Two entries in the list |
| Buried things | Always, more after low tide | Digs up a queen conch, a sea bean, a bottle neck, a sand dollar, a hermit crab that walks off, or a clam that squirts |
| Four strings | Always | Beside the chair of the old man by the road, see "Longer things to do" |
| The sail cart | Always | Beside the power station, see "Longer things to do" |
| Donkeys on the runway | Always, when the plane is not on the ground | The man in the red fire truck at the airport, see "Longer things to do" |
| The spyglass | Always | The old board beside the iron pots on Taylor's Hill, see "Longer things to do" |
| The long round | Always | The start with flags at the north corner of the big salt pond, see "Longer things to do" |
| Ghost crabs | Always | They pinch whatever is in front of them. Creep up from behind |
| Curly-tailed lizards | Always | On the walls along the road. Too quick to catch. If the cat sits still, they do their press-ups |
| A silver key anole | Until he has come along | See above |
| The pup goes hunting | Always, if the fox pup from Level 2 is with her | The pup is quick enough. It catches lizards, brings them to her, and lets them go again |
| Whales | Always | Far out in the west. First they blow, then they jump. It counts when she stands or sits still and watches the water, not when one jumps while she runs past |
| Flamingos | Always | See above |
| The lookout, the kite, the lost foal, the blowhole, every place on the map | Always | See above |
| The Salt Raker House | Always | See above |
| The horns, the stumps, dominoes and a drum, the hat maker, the shells, the bucket, the sloop, the salt on a rope | Always | See "On the way" |
| A chick on its own, two empty boxes | Always | See "Two quests" |
| Nests without a nest, empty beaches, out in the scrub, company on the way | Always | See "Out in the empty country". Four entries in the list |
| Behind the cows | Always | See "Out in the empty country". Wherever the herd is |
| The spice shelf, the ceiling fan, the mirror, the carved shelf, the screen door | Always | Upstairs in Pirates Hideaway |
| The yard of Pirates Hideaway | Always | The bush by the green stair, and under its steps |
| The pool | Always | In the garden behind Pirates Hideaway: an air mattress to cross on, a beach ball to bat to the other side, and a drink at the edge |
| The window, a guest's lunch, a kayak | Always | At the Coral Reef Bar & Grill, see above |
| The lost key, the blue rail, the lattice, menus and salt on the empty tables | Always | On its porch and under it, see above |
| Salt Cay Divers | Always | Right beside the Coral Reef Bar & Grill, open toward the ocean, see above. A talk on the bench, tanks that ring, a mouthpiece, a mask and a towel |
| Willy's Place | Always | On the shore south of the Brown House, see above. Once round the counter, a stool that turns, and a lap |
| The little store | Always | Behind the house next to Pirates Hideaway, down the far lane. A newspaper on the counter, loose cans, beads in a doorway, the top shelf, the floor in front of the refrigerator and the basket of a bicycle. The woman at the counter has a quest, "A mouse in the flour", and a dish for her afterwards |
| The school | Always | On the sea side of the street, just north of Dunscombe Point. Dots on the blackboard to be joined, a globe that spins and can be stopped, a paper airplane on the desk of the teacher, nine desks to cross without touching the floor, a frame that needs its last pieces of sea glass, a cow who looks in at the door, and the bell in the yard |
| Open doors | Always | The houses whose doors stand ajar, see above. In Balfour Town a radio, sea glass in a window, and a hermit crab in a bottle cap. In the South District a skirt that swings, a spool of thread, and a sewing machine. North of the airport a telephone, a tap that drips, and a hen that wants to be shown out |
| Royal terns | Always | They rest at the low end of the sea wall with their bills into the wind. Too close, and all of them go up at once |
| Conch fritters | Always | A laughing gull guards them on the dock, but it cannot look everywhere at once |
| Ride a baby donkey | Always | See above. The sights on the way pay extra |
| Catch a ride | Always | See above |
| The island cats | Always | Come up slowly, sit still, and say hello |
| The sea wall | Always | See above |
| The long hall, the four-poster, the nest | Always | In and under the Brown House, see above |
| The warm window, the piano, the rocking chair, the sea chest | Always | Upstairs in the White House, see above |
| The seat beside the pilot, the suitcase, the check-in counter, the luggage scale | Always | At the airport. The plane is not always there |
| A warm place, a patch of light | Always | At the power station |
| Washing day | Always | Clothes lines behind the houses, to jump at |
| High places | Always | The top of the White House, the boat loft, Little Bluff |
| The salt store | Always | A heap of salt in the ground floor of the White House, to slide down |
| The church bell | Always | Jump at the rope and hang on |
| The rooster | Always | A staring contest |
| A hammock | Always | Between two trees by the Brown House. Swing it with A and D |
| A nap with the other cat | Always | On the shady seat of a golf cart |
| Rock pools | Low tide | Small striped fish, a blenny that looks back, anemones that shut, chitons that will not come off |
| Somebody small | Low tide | A secret in the list until the cat finds the sea cave. A young green turtle that the tide has left behind, and that wants company on its way back to the sea |

Without points, just to be seen: two pairs of oystercatchers at the edge of the water, pelicans that plunge, an osprey with a nest on an old windmill, and cattle with their egrets.

The goal is 400 points, a bit more than a fifth of what there is. (It was 150 until the island had grown so much. Whoever had the portal open by then keeps it, see `before` in the level.) Everything together is worth 1924, or 1948 for a cat that comes with the fox pup. What can be done at any tide is worth 1882, so nobody has to wait for the sea.

When the cat first comes near the White House, St. John's Church, Pirates Hideaway, the Coral Reef Bar & Grill, Salt Cay Divers, Willy's Place, the Salt Raker House, Little Bluff Lookout, the Town Salina, the airport or the power station, the name appears with one sentence about the place.

## What is true to the place

- **The map.** One meter in the game is one meter on the island. The coast, the ponds and their walls, the roads, the tracks, the runway and the places of the 285 houses follow OpenStreetMap and satellite pictures. From south to north along the main street: the power station, the South District with Pirates Hideaway, the White House, the Salt Raker House, St. John's Church, the Brown House and the old salt shed, the hut of the Benevolent Society, Deane's Dock with its hooked breakwater, Balfour Town, Little Bluff with the cannon.
- **The buildings** are full size and built from photographs. The White House has its green shutters, outside stair, wide chimney and two old dock slips. The church has its red roof, red shutters and separate wooden bell tower.
- **The ponds**: brown, copper, pink, lilac and blue water with white salt at the edges, loose stone walls, the straight causeway, the channel beside it, and the restored red and white windmill.
- **The plants and animals** all live there. That includes the Turk's head cactus, the plant the islands are named after.
- **The music** follows the island's own, called ripsaw: concertina, a guitar made from a box, a goatskin drum, and a carpenter's saw scraped with a screwdriver. The three tunes are new.
- **The salt.** It was raked here from the 1600s to the 1960s, at first by enslaved people. The game says so in one plain sentence at the ponds, and makes no jokes about it.

- **What he asks about.** HMS Endymion, 44 guns, was lost on a rock south of the island in 1790, and the rock has her name now. Whalers worked from Whale House Bay and kept watch on Taylor's Hill. The south wells, the canals into the ponds, the old windmills and the Lucayans were there. The ospreys and the frigatebirds that rob them still are.
- **The empty country.** The salt ponds and the creek are an area of world importance for birds because of the least terns, with about 280 pairs, and Wilson's plovers and laughing gulls nest there as well. Its beaches are thought to be important for nesting turtles. The broken wing, the diving terns, the crabs that hunt young turtles, the land crabs that dig near salt ponds and eat leaves, and the leafwing that looks like a dead leaf are all true. So are the wild donkeys.

## What was squeezed, changed or left out

- **The other houses.** They stand where real ones stand and are as big, but how each of them looks is made up from a handful of kinds.
- **The pool behind Pirates Hideaway.** That there is one, that it has fresh water, a garden around it and a shallow part for children is known, and its outline follows a satellite picture, as does the deck at the far end. The tiles, the stones around it, the loungers, the umbrella, the path, the air mattress and the ball are made up.
- **Salt Cay Divers and Willy's Place.** Both are real, and stand where a map shows them. The outside of the shop, its sign, the tanks and the dark wall inside follow photographs. The rest of the inside, the man and what he says are made up, though all the animals he talks about do live on these reefs. The bar follows two photographs taken in the evening, so its colors by day are a guess, and so are its painted board, the chairs in their colors and everybody there.
- **The hills.** Heights are estimated from pictures and texts, not measured.
- **The tide.** The real one is under a metre. It uncovers far more here, because the game needs it to.
- **The sea cave** in Little Bluff and the blowhole at North East Point are invented. So are the back wall and the inside of the Salt Raker House, and what happens at the nine places he asks about: the shot from the gun, the skeleton, the bowl, the well behind the ponds, and how the windmill looks.
- **The lizards.** The silver key anole lives on Salt Cay: it is in the list of the islands' reptiles from 2026, and people photographed it there in 2025. The one in the game is about twice as big as a real one, so that it can be seen. The small **curly-tailed lizards** that run around in the sand are native to these islands too, but the same list says that they have disappeared from Salt Cay itself.
- **On the way.** The straw work, the goatskin drum, the saw and the concertina, cricket, model sloops with races between them, and conch pearls, about one in ten thousand shells, all belong to these islands. That boats blew a conch horn when they came in is true as well. Horns that stand on posts and are sounded by the wind are invented. So are the places of all these things. Dominoes and salt growing on ropes are known from elsewhere, but nothing was found about them for Salt Cay.
- **Four strings.** Sea beans, sand dollars and old bottles do lie on these beaches, a conch is taken out through a hole near the top, and sea beans were given to children who were teething. That bottles were kept for lamp oil, and his father's strings, are made up.
- **The sail cart.** The track is a real one, and the wind on these islands does blow from the east nearly all year, so it comes from the side there. The cart, the cans and the board are invented. Bushes close to that track are smaller than elsewhere, to make room.
- **Donkeys on the runway.** Donkeys and cattle do walk about freely on the island, and there was no fence toward the town, so donkeys did get onto the runway (Times of the Islands). That somebody chases them off before a landing, the bathtub, the drum and the five animals are made up. A bathtub as a trough is a common sight in the country elsewhere, but there is no source for one on Salt Cay.
- **The spyglass.** The lookout of the whalers on Taylor's Hill is real, and so is the way to find a place by two marks in one line; sailors still do it. The board, the walls, the posts, the beacons, the box and the spyglass are invented. Between the walls and the beacons no trees grow, so that they can be seen, only bushes.
- **The long round.** The track and the pond are real, and so are the donkeys, which carried the salt here once and now belong to nobody. The race, the gates, the board and the three names are invented. Nothing grows on the way through the scrub, to make room for three side by side.
- **The two quests.** The chick, the man with the boxes and all the brands are invented. What he has bought is what such boxes usually hold on these islands: nearly everything in the kitchen comes by boat or plane. GDT and SLX on the boxes are the real codes of the two airports.
- **The school.** There is one school on the island. It is not marked on any map that was found. One text puts Dunscombe Point with its old mill just past the school yard, others put the school close to the beach, and the only long house there, with a walled yard, fits that. Its stone walls and a new roof in 2005 are known. The rooms, the furniture, the work with sea glass and the cow at the door are after photographs of the real school. What is written on the blackboard, the drawings and the map are made up, and so are the colors of the doors and windows outside.
- **The open houses.** They stand where real houses stand, but which ones are open, how they look and everything in them is made up. They show nobody’s home. The music with a scraped saw, called ripsaw, does belong to these islands. The dress in the house where somebody sews is the national costume as it is described: white cotton, yellow, red, white and orange at the neck and sleeves, tan, green, turquoise and pink at the hem, and a sash that for Salt Cay is white. Its cut is made up. The call on the telephone in the third house is made up too.
- **Out in the empty country.** Where each of these things is was made up. Most young turtles come out at night and most land crabs in the evening; here they do it by day. Small animals are larger than life, so that they can be seen. No source was found for this one leafwing on Salt Cay itself, only for the Turks Islands, and none for so many yellow butterflies at once. In life many young turtles are lost, and here none is.
- **The eagle ray** is a common sight in the shallows of these islands and really does jump. That one comes into this very bay was made up.
- **The seasons are mixed.** Humpback whales pass from January to April. Young turtles, nesting birds and land crabs belong to the summer.
- **Left out:** the Methodist church, and the smaller herons and stilts. The inside of the church is closed. The only real names on signs are those of the Salt Raker House, Pirates Hideaway, the Coral Reef Bar & Grill, Salt Cay Divers, Willy's Place and the little store (the sign of the school only says what it is), and nobody in the game has the name of a real person.

## Still to decide

1. **Is the list too long?** There are about 80 entries now. It fits on a small screen because it stands in columns now and shows only the names of the finds. What they are is in the pause menu.
2. **How strict the water is.** It costs only time. Should a soaking also cost a few points, like the storm on the mountain?
3. **Anything you know about the island that is wrong here.** That is worth more than any photograph.

## Sources

Pictures and texts were used for looking and reading only. Nothing from them is in the game. The textures and models of the Photo setting are free ones: textures from [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) (CC0), people made from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) library (MIT, license in `public/photo/people/LICENSE.txt`), and scanned things from Poly Haven (CC0) and from five people on [Sketchfab](https://sketchfab.com) (CC BY 4.0, names and links in `public/photo/things/LICENSE.txt`).

- Visit Turks and Caicos Islands: [Salt Cay](https://www.visittci.com/salt-cay), [history and overview](https://www.visittci.com/salt-cay/about), [Balfour Town](https://www.visittci.com/salt-cay/balfour-town), [the salinas](https://www.visittci.com/salt-cay/salt-cay-salinas)
- Times of the Islands: [Inside the White House](https://www.timespub.tc/2007/01/inside-the-white-house/), [A Tour Back in Time](https://www.timespub.tc/2000/01/a-tour-back-in-time/), [Bringing the Past to Life](https://www.timespub.tc/2010/02/bringing-the-past-to-life/)
- For what the old man says: Turks and Caicos National Museum on [the salt industry](https://www.tcmuseum.org/culture-history/salt-industry/) and [emancipation](https://www.tcmuseum.org/culture-history/slavery/emancipation-beyond/); Times of the Islands on [the salt ponds](https://www.timespub.tc/2008/09/toiling-in-the-salt-ponds/), [the flag](https://www.timespub.tc/2014/01/from-igloos-to-lobster-legs/), [the whalers](https://www.timespub.tc/2019/07/the-hunt-for-whales/), [the salt trade](https://www.timespub.tc/2022/06/shaking-it-out/) and [the families of Salt Cay](https://www.timespub.tc/2007/09/salt-cay-family-robinson/)
- For what he would like to know: Visit Turks and Caicos Islands on [Whale House Bay](https://www.visittci.com/salt-cay/whale-house-bay), [Taylor Hill](https://www.visittci.com/salt-cay/taylor-hill), [Little Bluff](https://www.visittci.com/salt-cay/little-bluff-lookout), [South Creek](https://www.visittci.com/salt-cay/south-creek), [South Point](https://www.visittci.com/salt-cay/south-point), [Northeast Point](https://www.visittci.com/salt-cay/northeast-point) and [North Bay](https://www.visittci.com/salt-cay/north-bay); The Shipwreck Survey on the Endymion ([1](https://theshipwrecksurvey.com/?p=234), [2](https://theshipwrecksurvey.com/?p=1983)); Times of the Islands, [Going Under](https://www.timespub.tc/2019/12/going-under/)
- For the things on the way: Visit Turks and Caicos Islands on [straw work](https://www.visittci.com/nature-and-history/culture-and-heritage/turks-and-caicos-straw-work), [the Caicos sloop](https://www.visittci.com/nature-and-history/culture-and-heritage/caicos-sloop) and [the races with model sloops](https://www.visittci.com/events/valentines-day-cup); [ripsaw music](https://en.wikipedia.org/wiki/Ripsaw_music); [cricket](https://www.icc-cricket.com/about/members/associate/turks-and-caicos-islands); GIA on [conch pearls](https://www.gia.edu/gems-gemology/winter-1987-queen-conch-pearls-fritsch), National Jeweler on [how rare they are](https://nationaljeweler.com/articles/blog/6329-5-things-to-know-about-conch-pearls); Matador Network on [the conch horn](https://matadornetwork.com/read/go-beyond-beach-historic-things-turks-caicos/)
- For the donkeys on the runway: Times of the Islands on [life on Salt Cay](https://www.timespub.tc/?p=5560), and Visit Turks and Caicos Islands on [exploring the island](https://www.visittci.com/salt-cay/explore)
- For the empty country: [Key Biodiversity Areas](https://www.keybiodiversityareas.org/site/factsheet/19777) and [BirdLife](https://datazone.birdlife.org/site/factsheet/salt-cay-creek-and-salinas-iba-turks-and-caicos-islands-(to-uk)) on Salt Cay Creek and Salinas; Stanford on [birds that play lame](https://web.stanford.edu/group/stanfordbirds/text/essays/Distraction_Displays.html); National Park Service on [Wilson's plovers](https://home.nps.gov/foma/learn/nature/plover.htm) and [least terns](https://home.nps.gov/foma/learn/nature/least-terns.htm); Marine Ecology Progress Series on [young turtles and ghost crabs](https://www.doi.org/10.3354/meps13751); Times of the Islands on [land crabs](https://www.timespub.tc/2008/06/the-crustacean-invasion/) and [butterflies](https://www.timespub.tc/2005/04/the-butterflies-of-the-turks-and-caicos-islands/); Animal Diversity Web on [the blue land crab](https://animaldiversity.org/accounts/Cardisoma_guanhumi); U.S. Fish and Wildlife Service on [a leafwing](https://www.fws.gov/species/florida-leafwing-butterfly-anaea-troglodyta-floridalis); Visit Turks and Caicos Islands on [donkeys and cattle](https://www.visittci.com/nature-and-history/fauna), [things washed up at South Point](https://www.visittci.com/salt-cay/south-point) and [North Bay](https://www.visittci.com/salt-cay/north-bay); [dust bathing](https://en.wikipedia.org/wiki/Dust_bath)
- For the school: Government of the Turks and Caicos Islands, [list of schools](https://gov.tc/education/schools); [RTC on its pupils](https://www.rtc89fm.com/?p=13953); [Salt Cay News on the new roof of 2005](https://saltcaynews.blogspot.com/2005/07/); Visit Turks and Caicos Islands on [Balfour Town Beach](https://www.visittci.com/salt-cay/balfour-town-beach); Times of the Islands, A Tour Back in Time, see above
- For the dress: Times of the Islands on [the story behind the national costume](https://www.timespub.tc/2003/04/dressing-up-the-islands-the-story-behind-the-national-costume/), and Visit Turks and Caicos Islands on [the national costume](https://www.visittci.com/nature-and-history/culture-and-heritage/turks-and-caicos-national-costume)
- MaSS, the ship and coast archive of the Dutch heritage agency: [White House](https://mass.cultureelerfgoed.nl/white-house), [North Point wreck](https://mass.cultureelerfgoed.nl/north-point-wreck)
- Don Wiss: [photographs of Salt Cay, May 2007](https://donwiss.com/pictures/Salt-Cay-2007/)
- For what is adrift: Visit Turks and Caicos Islands on [beachcombing](https://www.visittci.com/nature-and-history/fauna/beachcombing-and-seashells), with the bottles, and on [sargassum](https://visittci.com/nature-and-history/flora/sargassum); Florida Atlantic University on [young turtles in sargassum](https://www.fau.edu/newsdesk/articles/sea-turtle-hatchlings-sargassum); Sea Glass Journal on [glass fishing floats](https://www.seaglassjournal.com/articles/glass-fishing-floats.htm); Wikipedia on [Pedra de Lume](https://en.wikipedia.org/wiki/Pedra_de_Lume); Times of the Islands on [the octopuses around South Caicos](https://www.timespub.tc/?p=6377)
- The shape of the island: satellite pictures (Esri World Imagery), for looking only
- For the lizards: R. G. Reynolds, [An annotated checklist of the native terrestrial reptiles of the Turks and Caicos Islands](https://doi.org/10.3897/zookeys.1290.198843), ZooKeys 2026; photographs of silver key anoles on [iNaturalist](https://www.inaturalist.org/taxa/36624), three of them taken on Salt Cay
- Map data: [OpenStreetMap](https://www.openstreetmap.org/#map=14/21.333/-71.208) and its contributors
