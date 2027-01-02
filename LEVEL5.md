# Level 5: The Kittiwake

**Status: a first version is on the website.** It opens after the Christmas market. `Play Level 5 (testing).bat` goes straight to it on your own computer.

The *Kittiwake* is a deep space exploration ship, named after a small seagull that spends its life far out over open water. She left Earth eleven years ago with 62 people on board. Since March she has been at the planet she was sent to, and in thirteen days everybody goes down there. Nobody on board has seen an animal since they left. Then a portal opens in the cargo hold, and a cat walks out of it.

The other levels are places where cats belong. Here **she is the only one of her kind for light years**, and everybody she meets has been missing something without knowing what it was. For the same reason the cat who was not chosen is not on board. Buddies that she brings along are.

## The twist: when the engines stop

The ship has no gravity of its own. What holds everybody to the floor is the push of the engines, so the decks lie across the ship like the floors of a tower, and "down" is where the engines are.

**Why the engines still run although the ship has arrived:** without them there would be no floor. She flies a small circle beside the planet, 850 km across and 10,300 km away from it, once around in 22 minutes, and the push points to the middle of that circle. (The game never says how long one round takes, because the sky outside the windows stands still.) They wait up there because of the storms on the planet, which end on day 4031, in thirteen days. The circle faces the planet like a wheel, so the planet always stands in the same windows. The engines rest because they have to cool down, 75 seconds each time. While the cat is outside in the shuttle, Tomek leaves them off, or the ship would fly away from her. A shuttle needs forty minutes once past the planet and back. Every new line, screen and picture has to fit this.

Every eight minutes the engines rest. A soft two-note chime sounds everywhere, the lamps along the handrails turn from white to amber, people take hold of something, and ten seconds later **everything that is not tied down floats**. So does the cat. Six seconds before the weight comes back the same two notes sound the other way round.

| | Under way | Drifting |
|---|---|---|
| How long | about 8 minutes | about 75 seconds |
| The cat | walks, runs and jumps as always | pushes off from whatever is under her paws and glides until she touches something. The camera decides the direction. A slow paddle with all four legs turns her and brakes her a little, so she is never stuck in the middle of a room |
| Things | fall when they are pushed | hang in the air, turn, bump into each other |
| What it opens | the floors | the tops of cupboards, the ducts, the whole shaft from bottom to top |

- **It is announced, and it is gentle.** Weight comes back slowly over two seconds, and a cat lands on her feet.
- **Nobody has to wait for it.** Near each open hatch there is an intercom to the engine room. Whoever presses it gets a pause at once, but not sooner than 40 seconds after the last one. Later in the level the engineer shows her the lever itself.
- **Everything that is loose stays where it lands.** After the first drift the galley looks as if a cat had been there. While she is on another deck somebody puts it all back (`#tidy` in `loose.js`).
- **Whatever is held can be seen to be held.** Crates, open cartons, the tool chest, pans, plates, spoons, cushions, blankets, plants and the charts on the bridge have straps, nets, elastic bands, clips or rods (`tools/ship/held.py`). Whatever isn't held floats: the loose things, and also the slices of carrot, the bits of onion, the bowls on the long table and the bags on which Noor sits (`adrift.js`). Those come down exactly where they were. If something new is put somewhere, it needs one or the other.
- **What floats keeps out of her way.** Things drift aside before they come between her and the camera.
- **She reaches what she reaches for.** A click on a drop is enough: she finds the way to it herself, also into the corner under the cupboard.

## The ship

One tower with a shaft through the middle. The shaft is 7 m wide, has a ladder all the way up, a small open lift behind clear panels, and a net at every deck. The lift comes when it is called. From the hold and from the bridge it goes to the commons, and in the commons it asks: *Up to the bridge* or *Down to the cargo hold*. Every deck has its own color on the walls and on the edge of its gallery, and its number, so that one always knows how far up one is. The rooms lie around it.

| Deck | What is there | What can be seen there today |
|---|---|---|
| 7 · Bridge | The captain, a half circle of consoles, and the big window forward | the room is finished, and two people are in it (see "The bridge") |
| 6 · Garden | The highest room of the ship: beds of soil, vegetables, three real trees, a fish tank, mist in the morning | nothing yet: a closed hatch |
| 5 · Commons | Galley, two long tables, a corner with sofas, a round window to the side | the room is finished, and ten people are in it |
| 4 · Cabins | Twelve doors, some of them ajar. What people took along from Earth | nothing yet: a closed hatch |
| 3 · Laboratory and sick bay | Microscopes, samples, a scale | opens last, once Matti is home: a complete checkup with Dr. Sen |
| 2 · Cargo hold | Crates in nets, a small shuttle, the inner airlock. She arrives here | the room is finished. There are seven open boxes, and two people work there |
| 1 · Engines | The drive, warm pipes, the lever | nothing yet: a closed hatch |

The shaft itself is finished, with the lift, the ladder, the nets and a gallery at every deck, and one can float through it.

Each deck is a ring about 25 m across inside, 3 m high, and 7 m high in the garden and the hold. No room goes all the way round yet: the hold takes 210° of its deck and the commons 150°, and there is a closed hatch at both ends of each.

In the hold stand a rack of white cargo bags behind nets and straps, containers, a workbench, open cardboard boxes, and *Tern 2*, the small shuttle that goes outside, tied down on its cradle. The pink wall belongs to the shaft on every deck, and arrows on it point to the hatch.

The commons are the warm opposite of the hold: oak, cork, wool, lamps with shades. Seen from the shaft, from left to right:

- **The tables** (left, sides 1 and 2): two long tables with benches for four on each side, a low bookshelf with plants, postcards from Earth between Juno's drawings, a tall bookshelf, a guitar on the wall, blankets in a net under the ceiling
- **The table with the ship** (in the open space between the shaft and the sofas): a low table with a sailing ship that somebody is building, half planked, with its plan, its glue and its clamps. She can jump onto it. The man who builds it sits on the floor at its stern, and beside him, in front of the edge of the carpet, lies a rolled up map
- **The round window** (straight ahead, side 0): a bench with cushions under it, two sofas that face each other, a low table and a braided rug. The middle of the bench is hers: from there the window fills the picture
- **The pink wall** (behind her when she comes in): the list of who does the dishes, and next to it the telephone with a cord that has been pulled much too long. On the other side the notice board, and Juno's marks and drawings
- **The cabinet** (right, side -1): games, an old radio, wool, plants, and in front of it a small table with a game of chess that has been going on for a while. On the floor a hopscotch made of colored tape, on the pink wall the marks of how tall Juno was every year
- **The galley** (far right, side -2): stove, sink, nine jars with the nine ingredients, mugs with ten different handles, and a counter with four stools, behind which Renzo stands

### The bridge

**How to get in.** With the lift, from the commons. The arrival leads to the commons first. There, as soon as she has met the first of them, somebody asks whether anybody has told the captain, and the log has it as *The captain does not know yet*. The quest *Meet the crew* leads there after Juno and Matti. `/?level=ship&bridge=in` begins right inside, for testing. `"shut": true` for deck 7 in `plan.json` would close the hatch again, and then nothing of the bridge is loaded.

It is the only dim room, because whoever looks out of a bright room sees nothing but the room. The light comes from the edge of the low ceiling, from strips at the foot of the consoles, from the lamp on the charts, from a small reading lamp on the arm of the captain's chair, which lights her book and her face, and from the screens. The lamps along the handrails are turned down there, and come up in amber when the engines rest. It takes 90° of the deck. Forward is up on this ship, so the window leans in over her. Seen from the hatch:

- **The consoles** (straight ahead): five in a half circle, with screens under a hood, square keys in groups, levers, a receiver with a cord. The keyboard that a cat can lie down on is on the one in the middle. On its hood stand a brass clock, a closed green folder and a kittiwake made of tin. The screens show what is true: the time, the day, whether the engines run, and when they rest next
- **Three chairs** of brown leather. The captain's has arms and a blanket and runs on two short rails in the floor, and the captain sits in it. The man on watch has the one on the right. The third is free, and a cat can sit on it
- **The window** (three sides, nine panes, the two outermost with their shutters closed): under the middle pane two orange cushions, the place to lie and look out. Somebody marks with a white pencil on the glass where the planet stood every fourth day. The crosses fit when one looks from where the captain sits. Outside are shutters that can show a film (see "Keys").
- **The table with the charts** (left): flat drawers, a lamp on an arm, a curtain that keeps its light out of everybody's eyes, one large chart that is being drawn. She can jump onto it. Next to it the folders of eleven years, a kettle, and a tape with an hour of rain on a tin roof
- **The rack** (right): instruments up to 2.1 m, and on top of it two folded blankets over a grille with warm air. That is the high place. The way up is a chest, then a locker, then the rack

Loose are two mugs, a pair of binoculars, a book, an apple, two pencils, a pair of dividers, a roll of tape and a flashlight. Everything else is tied down.

**The camera.** Behind a console, a crate, a counter, a workbench or the back of a chair the view rises until it can see over it, instead of coming close (`#rise` in `index.js`). It looks half a second ahead, so that it has begun before the thing is in between. It does not do that while she floats, because there she goes where the view looks. An invisible wall along the rail keeps her away from the glass, or there would be no place for the view when it looks back into the room.

**Room for people.** Sixty-two live here, so two alone would look abandoned. Ten are in the commons at once, two work in the hold, and two are on the bridge (see "The people"). Only one of the three rooms is ever drawn, which leaves enough for them.

**Outside the window** stand the real stars, from a catalog of all that can be seen without a telescope, moved to where they stand four light years away from the sun, in the direction of Barnard's Star. (The ship is at a small star that cannot be seen from Earth. It has no name in the game either.) The sun is one of them, beside Orion. Somebody has drawn a circle around it on the glass, written *home* under it, and made a stroke for every year. It fits when one looks from the bench. The one thing worth looking at is a pale planet with a thin ring.

Where things are lives in `src/levels/ship/plan.json` (the ship) and `src/levels/ship/rooms.json` (the furniture). The game and the tools in `tools/ship`, which model it and work out its light, read the same two files.

## How it looks

A ship that people have lived in for eleven years, not a showroom. The models are the International Space Station, research ships and submarines: off-white panels with scratches around the handles, blue handrails everywhere, straps, nets and hook-and-loop strips, printed labels and checklists, hatches with rounded corners, bundles of cable tied by hand. Warm light where people eat, cold light where they work. And in between what they made themselves: a knitted cushion, a painted hatch, a paper chain, a child's drawings.

- No glowing blue lines, no chrome, no holograms.
- Nothing taken from a film, a series or a game: no names, no uniforms, no ship shapes, no sounds.
- Outside: black, with real stars, and one thing worth looking at. The sun is one of the stars, and somebody has drawn a circle on the window around it.
- As in Level 4, the goal is the best picture the player's computer can show. The light is worked out in advance and stored.

## The people

Sixty-two on board. So far she talks to four of them: Renzo, Juno, Matti and the captain. As in Level 4 nobody has a name in the game until they have said it.

| | Who | What they miss |
|---|---|---|
| **Captain Adaeze Okoro** | 58, quiet, sleeps four hours a night. Animals are not allowed on the bridge, she says, and moves her chair a little so that there is room | Rain on a roof |
| **Tomek**, engineer | 44, hums, talks to the drive | Being surprised by something |
| **Hana**, gardener | 36, soil under her nails | Birds |
| **Renzo**, cook | 61, has cooked 12,000 meals out of the same nine ingredients | Somebody who comes back for more |
| **Dr. Amrita Sen**, doctor | 50, dry, very fond of facts | Being needed for something small |
| **Juno** | 9, born on board. She knows what a cat is. She has a book | She cannot say, because she has never had it |

**Who is there already.** Everybody has a place and something to do there, and everybody holds on when the engines rest.

| Who | Where | Under way | While the ship drifts |
|---|---|---|---|
| **Renzo** | behind the counter with the four stools | cuts onions, turns round now and then, takes the lid off the pot and stirs (`pot.js`) | goes to the stove at the chime and holds the lid down until the engines are back on |
| **Matti**, 54, draws the maps | on the floor, at the stern of the model ship | sands a plank, holds a new one against the ribs and looks along it | both hands on the edge of the table. Before that he puts down what he holds, and if his map lies on the floor he rolls it up and pushes it under its two bands |
| **Juno** | on the floor, her back against the pink wall | reads her book | the only one who lets go: she rises a little and goes on reading in the air |
| The man at the long table, and the woman with the dark hair across from him | the table next to the plants | he eats, she drinks | toes under the blue loops in the floor, a hand on the edge of the table |
| The man with the mug | alone at the other long table | holds his mug with both hands | a hand over the mug |
| The woman on the sofa | next to the round window | reads and turns a page | goes on reading, with one hand on the edge of the seat |
| The woman at the chessboard | the stool that faces the shaft | thinks, a hand on her chin | holds on to the table |
| The man with the ponytail, the woman with the gray hair | between the bookshelves, the galley and the cabinet | walk from one to the other, only one of them at a time, and stop when she stands in the way | hold on to a shelf, or pull themselves along the rail under the ceiling hand over hand |
| **Hold:** the man at the workbench, the woman at the rack | | he repairs a fan, she counts bags. For a part of the case he sits on the floor in front of the empty airlock | a hand on the bench, a hand on the rack |
| **Bridge: Captain Okoro** | in the chair in the middle, in front of the big window | writes in a book on her knees, looks up at the planet. What is behind her she sees in the window, as in a mirror | a hand on the arm of her chair, her feet on the rest |
| **Bridge:** the man on watch | at the console on the right | types, reads the screens, looks at the planet through his binoculars | both hands on the edge of the console, the binoculars float beside him |

**They have not seen an animal for eleven years.** Whoever sees her for the first time stops, looks for a long time and says one sentence. Two who sit together ask each other whether they both see it. After that they look up now and then, and sometimes say something. Never two at once.

**What they wear.** Work clothes that have been washed for eleven years, and no two alike. No badges, no stripes, no matching suits. Renzo has a striped apron, Juno a knitted sweater that was once an adult's.

All of them are Rocketbox avatars (MIT) with new hair, clothes and faces, made by `tools/ship/people.py`. Their movements were recorded from real people; hands, looks and everything without weight are worked out in the game (`src/levels/ship/figure.js`).

Juno is the heart of the level. She does not run to the cat. She has read that one should sit down, look away and wait. So she stays where she is, on the floor, and it is the cat who sits down in front of her, a little closer each time, until she lays her head on the open book.

**Kevin and the pup.** Nobody has seen a dog or a fox for eleven years either. Whoever stands nearest when one of them is seen for the first time says so, and somebody next to them answers, once and for all. Whoever of them comes along while the ship drifts floats at once.

## What there is to do

No action comes twice, neither from this level nor from the other four. A star marks what can be played already.

| | Where | |
|---|---|---|
| ★ **A drop of water** | Commons | Under way she presses the tap, and it runs for twelve seconds: she can drink from it, for no points. While the ship drifts the same water comes out as a wobbling ball. She taps it, it breaks into five, and she drinks them out of the air. What is left over falls down when the weight comes back. 28 points, about two pauses |
| ★ **Nothing falls** | Commons | Six mugs stand on round mats that hold them. Pushed off the table under way, a mug falls to the floor. While the ship drifts it hangs in the air, and when the engines come on again it comes down. 2 points for a mug that hangs in the air and 2 for one that comes down, 24 in all |
| ★ **Boxes** | Cargo hold | Seven open boxes of different sizes. A cat fits into all of them, some better than others. She turns round once and settles, and only then it counts. She stays in it when the ship begins to drift. 28 points |
| ★ **The red dot** | Shaft | A little survey drone measures the walls with a red point of light. It has never been hunted before. She catches the point five times, on the gallery in front of the commons, and then the drone puts out its lamp. 15 points |
| ★ **Juno's hoops** | Shaft | Five hoops tied to the railings, from the deck above the commons down to the cargo hold. While the ship drifts they float out into the shaft as far as their threads let them, and she flies through. 2 points each and 6 for all five in one pause. A quick cat needs about 20 of the 75 seconds. 16 points (the tap gives 28 since then, so that the sum stays the same but for 8) |
| ★ **A game of chess** | Commons | Somebody left in March, and it is still his move. She sits down on his stool and pushes a man, the woman on the other side answers, four times. 16 points |
| ★ **The telephone** | Commons | The cord hangs down to where a cat can reach it. She bats it twice, the third time the receiver comes off, somebody in the engine room says hello, and she can say something too. 12 points |
| ★ **Paper chains** | Commons | Three of them under the ceiling. She only reaches them while the ship drifts: then one end comes loose, and afterwards the chain hangs down to the floor. 12 points |
| ★ **The ship’s log** | Commons | It is on the tablet that lies on the table with the model ship, a heavy one with rubber corners and two buttons. She swipes to the next entry with a paw. Whoever was on watch has written down what happened in the hold that night: a blue light at six minutes past two that was gone after nine seconds, four kilos more on board, nobody missing, and two people who say that it is a cat. The captain has not been woken up for it. After the accident it goes on. 5 points |
| ★ **The girl with the book** | Commons | Four chapters of a book about how to meet a cat, see below. 18 points |
| **Loose parts** | Engines | Tomek's toolbox was open when the engines stopped. She catches the parts in the air and pushes them into the net |
| **The warm place** | Laboratory | The top of the big computer is the warmest place on board. She climbs up over the wooden cabinet beside it (built on December 31, 2026) |
| ★ **Something in the hold** | Bridge | The captain looks round twice, and must not see a cat. She hides, see "Quests". 24 points |
| ★ **Keys** | Bridge | She lies down on the keyboard under the big window. Letters fill the screen, outside the shutters come down slowly, and they show a film: a gray day at a pond, with real rain running down the glass. The room gets as light as on such a day. The captain knows what it is: the pond behind the shipyard, filmed on their last day, so that they would have some weather. It stops after half a minute, when she presses another key, or when she leaves the bridge. While the captain counts, the keys are not offered, and while the film runs the engines do not rest. 10 points, once; the film can be seen as often as she likes |
| **Ladybugs** | Garden | Hana counts them every evening. One is always missing |
| **The fish** | Garden | They swim differently while the ship drifts |
| **Eleven years** | Cabins | Behind each door that is ajar lies one thing from Earth. If she carries something from an earlier level, somebody recognizes it |

Together with *Dinner for sixty-two* (24 points) and *An unfinished map* (12 points) these are worth 255 points, and 275 as soon as Juno has asked her question (*What happened to Tern 1*, 20 points), and 295 with the robot (*What rattles*, 20 points), and 314 with Juno's three questions (*When?* 10 points, *How?* 4, *Why?* 5). Three small ones are on no list: 4 points for lying down next to Dario after the accident, 4 for lying down with Juno, and 2 for the lights in the commons. With the garden (30 points: getting in 2, Hana's ladybugs 12, the tree 6, the fish 6, digging 2, the birds 2) that makes 354, and with the buddies (16), the mitten (4) and the table (6) it is about 388. That is what the ship has to give until Matti is home. After that the engine room opens (57 points and 2 for getting in, see "The engine room"). The paper stars (20), the round rug (9), the soap bubbles and the sheet in the hold (18) came later, so it is about 435 before she leaves. That has to stay below 520, so that Tabby with her quarter more does not fill the meter on board. The goal is 650, and the portal is not on board, see "The end".

**Rules for every talk and quest.** She can leave at any time, a way out is always on the screen, and walking away closes the talk. A quest is offered, can be turned down, ends with a thank-you or a reward, and is then over for good. Nobody has a name before they have said it. Whoever has said it once keeps it. **Nothing may wait for something that nobody ends:** whatever holds up the engines or the lift has to end by itself when she leaves the room, reloads the page, is caught by a drift, opens the menu or changes the cat or a buddy there.

**What is said and done.**

- ★ **The arrival.** A portal opens in the middle of the hold and she walks out of it, a second and a half by herself, or less if somebody is already pressing a key. The camera stands from the first moment on where it is going to stay. It closes behind her. The woman at the rack and the man at the workbench turn round, and what they say to each other is the whole explanation: that is a cat, how does a cat get in here four light years away from the next one, somebody has to tell the others, they are up in the commons. Nobody waits for the end of it: she can leave in the middle, and then they stop. After that the log says *Upstairs*, with the way to the lift, and in the shaft what to do next, also while the engines rest and the lift stands still
- ★ Renzo offers *Dinner for sixty-two*: three of his jars have floated off, and he cannot leave the pot. They have a loop of string round the neck, so she carries them in her mouth, one after the other: the beans from under the long table, the salt from the floor in front of the cabinet, the onions from the empty sofa next to the window. All three lie where she can simply walk up to them. A jar is always either where it was caught, in her mouth, or on the counter, so none can get lost, whatever the ship does. The reward: a bowl of the only thing on board that smells of fish. 24 points
- ★ Juno reads out of her book how to meet a cat (*How to meet a cat*, 18 points). It is always the cat who goes on, with a click, and she can get up at any moment: a scene that is not finished begins again the next time, and what is done stays done
  1. She sits down, not too close, about two meters away. Juno does not look at her. She may stay or not. If she stays, both sit there quietly for a few seconds, and at the end Juno looks up for a moment. 4 points
  2. A little closer. Juno closes her eyes slowly and opens them again, and the cat does the same. 4 points
  3. Closer still. Juno holds out one finger, and the cat smells it. 4 points
  4. Juno puts the open book on the floor beside her and waits. The cat comes and lays her head on it. Now Juno says her name, touches her for the first time, and thanks her. 6 points

  Afterwards the cat can lie down next to her again whenever she likes, for no points. The two who walk about turn round instead of walking through between them, Kevin and the pup sit down on the far side and watch, and the ship does not begin to drift before the cat has got up

- ★ The man with the little ship draws the maps on board, and one of them he shows to nobody any more (*An unfinished map*, 12 points). She sits down with him, he turns round to her, gets onto his knees and rolls the map out between them. There is the way of the ship with a mark for every year, and a thin red line to something that is on no list. 4 points. When she is ready she lies down on it, with a click. He does not chase her away: he draws round her with his pencil, from the tip of her tail to the tip of her tail, and she only has to stay where she is for a quarter of a minute. From then on there is an island on the map that has the shape of a cat. 8 points, and his thanks
  - She can get up at any moment. If he has drawn a part of the line already, he goes on from there the next time, and what is done stays done, also after a reload
  - Afterwards the map lies open on the floor and she can lie down on it again whenever she likes. While the engines rest it is rolled up, and a few seconds later he spreads it out once more. If she is still on it he waits until she has moved
  - What is on the map was drawn beforehand (`tools/ship/chart.py`) and is part of the case, see below. All of it can be read from the start, but nobody points at it

## Quests

In the log, as in the other levels. Each is offered, can be turned down, can be left at any time, and ends with a thank-you or a reward.

1. ★ **Something in the hold** (the captain): the log says that something alive has come on board, and the two in the hold say that it is a cat. The captain has to sign every night that there is no animal on the bridge, and she does not sign what is not true. So she asks the cat to see to it that she does not find one: she closes her eyes and counts to twelve, and then she turns round once in her chair and looks at everything. She does it twice, the second time the other way round and with a look back in between, and she then begins where the cat was the first time, so that is no good any more. **What the cat does here is hide**: behind a console, behind the table with the charts, on top of the rack, or simply behind the captain's back all the way round. The screen always says whether she could be seen where she is, and *Hide here* makes her crouch and shows her and the captain at the same time. If she has had enough she goes back to the captain or leaves the bridge, and it begins again whenever she likes. Whoever is found has lost nothing, the captain says that it may have been a shadow, and counts again. After the third time in a row she writes for a while, and counts again when she is asked, because while she counts the engines do not rest. At the end she signs, says her name, and moves her chair a little, so that there is room for a cushion next to it: nobody has ever written down a rule about that place. There the cat can lie down whenever she likes. 8, 10 and 6 points. If Kevin or the pup are in the room, she signs that she has seen no cat, but a dog
2. **Dinner for sixty-two** (Renzo)
3. **The missing ladybug** (Hana)
4. ★ **What rattles** (Dario): there has been a noise in the ducts for three years. Only somebody very small could find out what it is. See "The robot behind the vent"
5. **A complete examination** (Dr. Sen): she has to weigh a cat, on a ship where things weigh nothing for a part of the time
6. **The book about cats** (Juno): five things are in it that she has never seen one do

## The end

The goal is 650 points (`GOAL` in `goal.js`). Whoever had 500 or more before it was raised on December 31, 2026 keeps the old one (`FORMER`, and the note `more` for everybody else). It is one meter for the ship, for what is outside and for Matti's World, and it is much more than the ship can give before she leaves it (about 435 with the games for the rests, and 545 for Tabby with her quarter more). With the decks that open at the end the ship has more than that to give, but by then she has been to Matti's World. What she does outside and on Matti's World counts one and a half times (`FARTHER` in `goal.js`, `level.worth`): whoever follows the story on board has about 200 points, the letters, Matti's things and the map bring about 170 more, and the rest comes from other things outside and on Matti's World, or from the decks that open once she is back on board with Matti.

**There is no portal on board.** It stands on Matti's World, at its highest place, so she needs the card and the shuttle first. If the meter is full before that, the game only says where the portal is not (`AWAY` in `goal.js`), and later where it is.

## The case, the shuttle and Matti's World

*Decided on 2026-12-28, built. The solution is in `MYSTERY.md`: do not open it if you want to play this without knowing.*

After the first hour on board the level becomes a **murder mystery**, a quiet one: nothing gruesome, no body, no violence. One of the crew takes *Tern 1* out to look at something that nobody else believes in, and far away from the ship there is a light without a sound. Everybody takes it for an accident. Juno does not.

**The cat is the detective** because nobody lowers their voice in front of a cat. She listens, finds, carries and tries things out, and Juno writes it down. Juno's notebook is the page of the case in the log, with three questions: *When? Where? Why?* At the end everybody sits at one table, and the cat sits down in front of the one who did it. Whoever is wrong has lost nothing and is told what does not fit.

**Whoever solves it belongs to the crew.** She gets a card on a ribbon, and with it access to the ship's computer: the lights, the pauses of the engines, the big window, the airlock, and *Tern 2*.

**The shuttle** flies gently and cannot be broken. It has a **tractor beam** that pulls things closer and holds them, and two **robot arms** that she moves like her paws. With them she takes hold of what drifts out there, repairs something on the outside of the ship, and finds things that somebody has lost.

**One small planet is within reach.** She can dive into its air and land, and then its map is loaded: a strange and beautiful world on a sphere so small that one sees it curve, and that one can ride around in a few minutes on an animal that lives there.

**A small robot comes along** *(wished on 2026-12-28, the way to it is built)*. A quest leads to it, and after that it is a buddy like the pup, the lizard and Kevin: it can be chosen in the menu in every level, two at most, and it has its own scenes with each of the other three.

**Buddies can help** *(wished on 2026-12-28)*. On board, outside and on Matti's World there are things that one buddy, or two together, make easier or find by themselves: the pup has a nose, the lizard fits into gaps and climbs walls, Kevin is strong and loud, the robot knows the ship from the inside. None of that is ever needed for the case, the card, the shuttle or the landing. A cat who comes alone gets everywhere, by a longer way. So whoever she has with her decides what she discovers, and a second round with other company finds other things. A few finds belong to one buddy or one pair alone; the log does not list them as missing.

### The accident, built on 2026-12-28

`farewell.js` is the scene, `guests.js` what the people in it do with their hands, `lock.js` the inner hatch of the airlock, and `tern.js` what passes outside the window. What is behind it is in `MYSTERY.md` and not here.

- **What happens.** Matti flies *Tern 1* once past the planet and back, alone, out at 18:40 and back at 19:20: *forty minutes*, everybody says it, the captain too, over the loudspeaker. He says goodbye, gives Juno a small radio, puts on the orange flight jacket with his name, takes the lift down, goes into the airlock, and the hatch closes. She can go along all the way. Then *Tern 1* passes close in front of the round window with him behind the glass, he raises his hand and winks twice with the lamp. The small light crosses in front of the planet, goes behind it and comes out again. **Later** (the picture goes dark for a moment) everybody sits at the tables, his bowl stands there, and the bridge says that he is on his way home. The light grows, winks once, and before the second time there is the white light, without a sound.
- **Everybody has something of their own** in the minute after it: a long silence first, and what they do instead of talking. Then short sentences, the telephone, and the captain, who comes down into the commons in person. She speaks in two parts, and each line stays until it is clicked away.
- **What the cat can do:** sit on the ledge under the round window, from where the view goes by itself to what matters, and afterwards lie down next to Dario on the floor behind the sofa.
- **When:** she has met Matti, Juno and the captain and has 60 points, and she is not in the middle of the map (with 100 points it no longer waits for that). The stage is set while the camera is in the shaft or on the bridge, or while the level loads, so that nobody is seen jumping to another place. It begins the next time she comes into the commons. If she is on another deck then and has nothing left to do, Matti speaks over the loudspeaker after a while and says that he is about to fly, and the quest *A shuttle flies out* shows her the way.
- **She may do what she likes.** What is said and what happens next waits until she is in the commons and nobody else has her: a talk, the menu, a stool at the counter. If she leaves, it goes on when she comes back. Only Matti does not wait: once he has said goodbye he goes. If she is on another deck when the captain speaks, it comes over the loudspeaker. A click on *Leave* skips only the part that is being said.
- **What is in the window** waits until she looks at it, or stands or sits near it. Juno calls her now and then, the view turns there by itself if she stands near it and does nothing, and after a while it happens anyway: he flies past after about two minutes, and the light comes after about four and a half.
- **He is never in two places.** `M.leave()` takes his figure off the ship before *Tern 1* can be seen. The man with the mug, who looked like him, now has white hair and a green jacket.
- **After a reload** it goes on from the last of these notes: `fare1` it has begun, `fare2` the engines have rested, `fare3` he is gone, `fare4` he is on his way back, `farewell` the light has been seen and it is over for good, `fare5` the captain has spoken.
- **While it runs** the engines do not rest by themselves, and the engine room says no when she calls.
- **Afterwards** Matti is gone, his ship stands there as he left it, his map hangs next to the door, and a steel nut stands in for the white king (until the note `o_king`). Everybody has one quiet sentence, once, and nobody smiles (`crew.grave`). The points of his map that nobody has fetched are taken off the list. If the map was begun and is not finished, its card stays open until she has looked at it on the board, where Juno has a sentence about it (`matti3`).
- **The evening** stays for as long as the case is open. From now on everybody speaks with other words: `LATE` in `words.js`, and `late` in the files of Juno, the captain, Renzo, the telephone and the game of chess. What could be played before can still be played, without a fanfare. Whoever has not cooked with Renzo yet still cooks for sixty-two: he keeps Matti's bowl warm (`din_late`)
- **To look at it:** `/?level=ship&story=` and then `farewell` (on the gallery in front of the commons, right before it), `goodbye` (after the pause of the engines), `flown` (he has just gone), `return` (he is on his way back), `lost` (after the light, before the captain has spoken; this is what comes after a reload) or `evening` (after all of it). Nothing is saved there.

### Matti is alive, built on 2026-12-30

The user's wish: he is found alive on Matti's World, with early hints, so that it isn't stressful. The front of *Tern 1* is an escape pod that launches by itself, and he landed on his small world in it. The parachute opened only in the planet's air.

- **The hints:** right after the light his radio clicks twice (`clicks`, `farewell.js`), again and again, and from then on people say that they are looking for him. The dish outside hears that the clicks come from the small light.
- **Up there** (`planet/matti.js`): the escape pod, the parachute and Matti beside the flat stone at the highest point. Notes `mat_seen`, `mat_found` (15 points). He puts his pencil to use if she has it with her, and otherwise sits down in Tern 2 while she is somewhere else. Quests `planet:matti`, then `planet:home`.
- **The flight** (`space/home.js`): he sits beside her. At the large round window she can switch the lamp off and on, and that is his wink for Juno (`mat_wink`). It is not needed, the hatch is always open. Note `mat_flew`, quest `space:home`.
- **On board** (`ship/home.js`): `mat_home` is written as soon as she is on the ship again, also if she came through the portal without him. He sits at the long table with his soup, in his jacket, with Juno and the captain behind him; she jumps onto the table in front of him (`hom_done`, 15 points, quest `ship:home`). When nobody looks he goes back to the model ship. Everybody has other words (`HOME` in `words.js`), `crew.grave` is off, the bridge counts 63 again.
- **The order:** finding him comes before the map in every list (`ship:clicks`, `space:clicks`, `planet:matti`). The map goes on once he has been visited.
- **To look at it:** `/?level=ship&story=home` (found, not visited yet) and `back` (after that).

### A question from Juno, built on 2026-12-28

`inquiry.js` is the story, `scene.js` how she sits down with somebody and listens, `ribbon.js` the ribbon, `notebook.js` the notebook on Juno's knees and in the menu. This is where the case begins, and it plays in the commons and in the cargo hold.

- **When:** the evening after the light. If she stays in the commons the picture goes dark for a moment (*Later that evening*), and everybody is back in their place. If she leaves, that happens while she is away. A little later Juno calls her, through the room or over the loudspeaker, and it is in the log as *A question from Juno*. She can say *Not now* and come back whenever she likes.
- **What there is to do** (*What happened to Tern 1*, 20 points in five steps): the man from the workbench sits on the floor of the hold, in front of the empty airlock, with a screw in his hand that he has left over. She takes it, bats it to the fan that stands next to him, and there it fits. Something red flutters at the air vent next to the airlock, and she catches it with a leap. She carries it in her mouth to him and then to the woman at the rack with the bags. Juno writes three questions on a new page and turns the notebook round for her.
- **How it ends:** Juno thanks her, says that she will look into it and that it can wait, and the card is closed. Nothing is left open in the log until the next part is built.
- **Juno's notebook** is a page of the pause menu as soon as Juno has asked. It holds only what has been found, a sentence for each thing with a small drawing, and later the three questions. What to do next is on the card of the quest.
- **Nothing can get lost.** The screw is back in his hand if she leaves the hold or goes too far away, and it always comes back out of corners. The ribbon stays in her mouth until somebody takes it, also after a reload, with the other cat, and while the ship drifts. With the ribbon she cannot carry a jar, and the other way round. A talk can be left at any moment, and what was half done begins again.
- **The engines** give her 45 seconds after every step before they rest. If they do rest, the card says that she has to wait for a moment.
- **After a reload** it goes on from the last of these notes: `case_call` Juno has called, `case1` she has asked, `case_screw` the screw is in the fan, `case_red` the ribbon is caught, `case_pin` the man on the floor has seen it, `case_list` it hangs on its hook, `case_three` the questions are written down.
- **To look at it:** `/?level=ship&story=` and then `evening` (Juno calls after a few seconds), `call`, `case` (he sits in front of the airlock), `vent` (something red), `ribbon` (it is in her mouth), `rack`, `notebook` (back to Juno) or `three` (all of it done). Nothing is saved there.

### When?, built on 2026-12-28

The first of Juno's three questions. `when.js` is the story, `drawn.js` what is on the pages of the notebook, and `strip.js` the paper strip of the survey drone. What comes out of it is in `MYSTERY.md`.

- **When:** about a minute after the third question has been written down, in which nothing else happens. Juno calls, through the room or over the loudspeaker. She can say *Not now*.
- **What there is to do** (*When?*, 10 points in seven steps): lie under the long table and listen, put a paw on an answer and on a line in the notebook, ring up the engine room and meow, put a paw on those who were not there, go from the bridge to the hatch of the empty airlock and back while the engines rest, pull on the drone's paper strip, and carry a piece of it to Juno in her mouth. Afterwards the answer stands under the first question, in the notebook and in the menu.
- **Choosing on the page:** W A S D or the wheel, and a click puts her paw there. A wrong one costs nothing, and Juno says why it does not fit.
- **The one pause that waits for her:** for this the intercom on the bridge always gets her a pause, and it lasts until she is back. The clock counts up and shows how long she took, so nobody can be too late. A good way takes 60 seconds with Shift and 80 without; above 75 Juno says that a person with hands is faster. After five minutes the story goes on without it. While the clock runs nobody else begins to talk.
- **The drone** comes to the gallery and holds still there (`stay` in `dot.js`), and the red dot is off as long as it does.
- **Nothing can get lost.** The strip hangs there until she takes it, and then it stays in her mouth until it lies on the page, also after a reload.
- **After a reload** it goes on from the last of these notes: `when_call` Juno has called, `when_ask` she helps, `when_ears` she has listened, `when_line` the wrong line is found, `when_phone` she has rung, `when_who` it is clear who was not there, `when_run` it can be done, `when_strip` it is in her mouth, `when_done` Juno has thanked her.
- **To look at it:** `/?level=ship&story=` and then `when`, `table`, `line`, `ring`, `who`, `clock`, `strip`, `paper` or `whendone`. Nothing is saved there.

### Where? and Why?, built on 2026-12-28

The other two questions. Both are open at once, and either can come first. `how.js` and `why.js` are the stories, `page.js` is what all three questions have in common (putting a paw on something on the page, lying things down on it, drawing), `blanket.js` the blanket that gives way under a paw, and `letters.js` the two printed letters. What comes out of it is in `MYSTERY.md`.

- **When:** about a minute after the answer to *When?*, in which nothing else happens. Juno calls and asks for both in one talk. She can say *Not now*. When one of them has its answer, the marker goes over to the other.
- **What there is to do in *Where?*** (4 points in four steps): knead the blanket on top of the rack on the bridge until something hard comes out, carry it to Dario, hear what it is for, and put it on Juno's page.
- **What there is to do in *Why?*** (5 points in six steps): lie on the lap of the woman with the gray hair while she reads her letter aloud, put a paw on Juno's drawing, lie down on the keyboard of the bridge, carry a sheet of paper to Juno, jump up at Matti's map so that it comes down, and put a paw on what is written on it.
- **Nobody on the bridge sees the sheet** (2027-01-02, `#unseen` in `why.js`): `naps` lets the captain sleep with her back to the window, `afar` keeps Emil at his binoculars (both in `crew.js`). She sleeps from the moment the keyboard is wanted until the sheet has left the bridge, wakes up when she is talked to or when the cat kneads the blanket, and drops off again seven seconds later. While the cat has the sheet neither of them can be talked to, and while she kneads, the sheet lies behind her on the rack (`parks`), so nobody down there sees it.
- **Nothing can get lost.** What she carries stays in her mouth until it lies where it belongs, also in weightlessness and after a reload. The map hangs back on the wall later, when nobody looks.
- **Nobody else calls in between.** From the moment Juno has asked one of her questions until it has its answer, *What rattles* does not make its first call (`#waits` in `index.js`), because that would take the marker along. If it has already begun, it goes on.
- **The page in the menu** has a line *What Juno wants to know now*, one sentence for each step (`seeks` in each of the stories). Whoever comes back after a day finds there where to go on.
- **After a reload** it goes on from the last of these notes. How: `two_call` Juno has called, `two_ask` she helps (counts for both), `how_pin` it is in her mouth, `how_valve` Dario has told her, `how_done`. Why: `why_ruth` the letter, `why_sum` the drawing, `why_sheet` the sheet is in her mouth, `why_same` Juno has seen it, `why_map` the map is down, `why_done`.
- **To look at it:** `/?level=ship&story=` and then `two` (Juno asks), `rack`, `pin`, `valve`, `howdone`, `ruth`, `sum`, `keys`, `sheet`, `map`, `note`, `whydone`, `lasthow`, `lastwhy` (the last step of the last question) or `answers` (all three have their answer). Nothing is saved there.

### Everybody at one table, built on 2026-12-28

The end of the case. `table.js` is the story, `badge.js` the card that she wears from then on. Who says what is in `MYSTERY.md`. 6 points: 1 each for *who*, *when*, *how* and *why*, and 2 for the card.

- **When:** half a minute after the last answer, in which nothing else happens. The captain calls everybody to the long table, over the loudspeaker or in person if the cat is on the bridge. As soon as she is in the commons and has nothing else to do, it goes dark for a moment (*Half an hour later*), and everybody sits there.
- **What there is to do:** go along the table and sit down in front of somebody (W A S D and a click). Then take one of the six things that lie in front of the captain, three times, once for each question. And at the end turn around, so that the captain can hang the card round her neck.
- **A wrong person or a wrong thing costs nothing.** Everybody has their own answer, and it says what does not fit. After the fourth wrong person, and again after the seventh, Juno says where to look. On her page with everybody on it, those who were there have a tick.
- **She can leave at any moment**, also in the middle of a sentence. She stands on the table then and can go on right there, or jump down and come back later. Everybody waits. What has been said is not said again, except for the part she left in the middle.
- **Nobody interrupts.** From the call until everybody is home again the engines do not rest (`parting`), nobody else calls (`asking`, `busy` in `table.js`), and only the lift, the hatches and the intercom can still be used.
- **Afterwards** everybody goes home while nobody looks, or after 25 seconds in the dark (*Later that night*). Everybody has something new to say (`SOLVED` in `words.js`), the log has two new entries by the captain, on the tablet and on the bridge, and the marker goes over to *Tern 2* (`out.js`).
- **The view** stays at the near end of the table, higher than she is, and only turns and zooms to whoever talks, so nothing ever stands in front of a face.
- **After a reload** it goes on from the last of these notes: `tab_call` the captain has called, `tab_set` everybody has heard why, `tab_who`, `tab_when`, `tab_how`, `tab_why` (counts when the three have gone out), and `card`, with which she can use the ship's computer.
- **To look at it:** `/?level=ship&story=` and then `gather` (the captain has called; go to the commons), `seat` (who?), `proof` (when?), `proof2` (how?), `truth` (why?), `card` (the captain has something for her) or `solved` (all of it is done). Nothing is saved there.

### The ship's computer, built on 2026-12-28

`computer.js`: the chair to the left of the captain, a card reader on a bent arm, the list on the screen, and the lamp over the hatch in the hold. `out.js`: the hatch itself. No points, but it is the way to the shuttle.

- **When:** as soon as she has the card (note `card`). The marker of the quest *Tern 2* stands over the empty chair.
- **What there is to do:** sit down, hold the card to the reader, and choose from the list with W, S and a click. *TERN 2* comes first: *GET HER READY* checks five things, Dario and the captain say something, and the lamp over the hatch turns from red to green (note `tern_ready`). Then the marker goes over to the hatch.
- **The other lines:** the light in the commons and on the bridge (day, evening, night), rain or snow in the big window, a rest for the engines, the mail, and *GET UP*. What she sets the lights to is kept until the browser tab is closed.
- **The hatch before that** gives a low tone and says where to go first. Once she is ready, or has been out before (note `out`), nothing asks again.
- **She can leave at any moment** with the space bar, also in the middle of the checks. Then they begin again the next time. The card is held to the reader by hand only once (note `comp_card`).
- **To look at it:** `/?level=ship&story=desk` (behind the captain, on the way to the chair) and `/?level=ship&story=ready` (in the hold, the lamp is green). Nothing is saved there, so a flight from there begins and ends with whatever was saved before.

### The garden, built on 2026-12-28

Deck 6, a ring of 150° and 7 m high, right under the bridge. `garden.js` is the room, `hana.js` the gardener, `fish.js` the tank, `tree.js` the apple tree, `soil.js` the empty bed, `birds.js` the speaker, `tomato.js` the tomato, `leaves.js` everything green, `haze.js` the morning, the water and the light of the planet, `air.js` what hangs in the air (beams, pollen, petals, and drops while the engines rest). What stands where is in `garden.json`, and the shapes come from `tools/ship/garden.py`, `edible.py` (the vegetables along the path and on the arches), `racks.py` (the crops on the walls, the troughs, the pots, the orange tree) `greens.py` (where they stand, and all other green) and `tied.py` (the nets, straps and clips). Whatever would float off in a rest is held: nets over loose soil, straps over pots and trays, clips for the cans. Only leaves and petals may drift. The garden feeds the ship, so what one sees first is food. Nothing grows in the hatch: `greens.py` takes away every leaf that has a corner in its opening, its frame or the shaft.

Three lights are baked: the lamps, the small lamps along the handrails, and the planet through the tall window (`day`). Warm behind her and cool in front of her is what makes the picture. Nothing lies in front of the window but a few leaves: space stays black.

- **Getting in** (2 points). The hatch is locked until *Something in the hold* is done and the captain has said what she is called. In the same breath she says that the garden is open. From then on it stays open, also in a saved game that is further along. Until then the leaf of the hatch is closed and nothing gets past it; if she scratches at it, she hears that the captain decides who goes in. The rooms behind it are only loaded once it is unlocked, which takes about a quarter of a minute, and until that is done the hatch says that the lock is opening. No plant may grow through the opening: the hatch has to be able to close.
- **Twenty-four ladybugs** (12). Hana counts them every evening, and one is always missing. It is on the bench under the tall window, because it goes to the light. It rides home between the cat's ears.
- **Nine fish** (6). A slow paw on the glass, and they follow it one after the other. A hasty one, and they are behind the stones for a while. Nobody can reach them.
- **The basket in the apple tree** (6). From the moss onto a low limb, along it, and up to the basket with the blanket.
- **The empty bed** (2). Nothing is planted there yet, so she may dig: soil flies, the hole and the heap stay as long as the level is open, and so do the prints of everybody who walks across. Hana sees it on her nose afterwards.
- **What a morning sounds like** (2). The small speaker on the bench under the window plays a recording of one morning on Earth, a little less than two minutes long. The lamps go down, mist comes, and it gets light from one end of the room to the other. She can get down at any time, and it goes on. She can also switch it off. It is over when she leaves the garden, or when the engines are about to rest. Hana's birds are the only thing she misses that is on board; the rain belongs to the captain.
- **The tomato** (nothing, and on no list). A ripe one lies in the passage beside the tomatoes and can be batted like the mugs. It stays in the garden and goes back to its place when nobody is there. Hana takes it for the soup.
- **When the engines rest** the soil lies under nets, only the empty bed has none: the crumbs from the last digging rise and are gone after a few seconds. The tomato floats. Nobody digs then, and the birds stop.
- **At rest** the lamps go down to amber, the planet takes over, petals and drops float, and the tank keeps a small lamp of its own.
- **How much is drawn.** Leaves get fewer and larger farther away (`leaves.js`), and the small things have two classes (`tiny` and `mid` in `garden.py`), which are only drawn near by. At most 1.5 million triangles on Photo with two buddies, and 350,000 on Low without them.
- **Later in the story** Hana has other lines, quieter ones (`grave`). She knows nothing that belongs to the case.
- **Notes:** `garden_told`, `garden_in`, `met_hana`, `hana_ask`, `hana_yes`, `hana_has`, `hana_done`, `dig_done`, `dig_worm`, `told_dig`, `told_worm`, `birds_done`, `birds_told`, `birds_late`.

### The robot behind the vent, the way to it is built

*The scene after the first part of the case, wished on 2026-12-28.*

`robot.js` is the robot, `lint.js` the quest (*What rattles*, 20 points in four steps). Built: Dario asks her to listen with him, she finds out which vent it comes from, opens it, takes the empty battery out of a small machine and brings it to him, puts the charged one in, and it wakes up and goes with her. To look at it: `/?level=ship&story=` and then `rattles`, `listen`, `machine`, `empty`, `charged`, `lint` or `quiet`. Still a design are its scenes with the others and most of what follows here.

A small service robot, as big as a shoe box, with two tracks, one round lamp for an eye and a soft brush in front. It was built to keep the air ducts clean, and it has been standing behind the air vent next to the inner airlock for three years, because its battery ran down there. That is also what has been rattling in the ducts (*What rattles*).

- **How she finds it.** Once the ribbon is gone from the vent she hears something behind the slats when she passes: two short tones, and a lamp lights up and goes out again. She scratches at the vent, it opens like a small door, and she can look in.
- **What it needs.** A battery. Its own is flat, and Dario has a charged one at his workbench, next to the fan.
- **How it thanks her.** It goes once round her in a circle, brushes the floor in front of her paws, and follows her. From then on it is in the menu under the buddies, like the pup, the lizard and Kevin.
- **How it talks.** Tones and its lamp only, no words. Its eye looks where she looks. It is afraid of nothing, and it is careful with everybody's feet.
- **While the ship drifts** it holds on to the floor with a magnet, and is the only one on board for whom nothing changes. It lets her hold on to it.
- **With the others.** With the pup: the pup chases the light of the lamp on the floor, and the robot lets it win. With the lizard: the lizard sits down on the warm back of the robot and rides along. With Kevin: he brings a ball, the robot brushes it and gives it back, and so on. With two of them at once nobody is left out: whoever is not playing sits down beside them and watches.
- **In the other levels** it does what it can do there: on snow it leaves a cleared track that is good for walking, on the beach it rakes the sand, on the farm the hens follow it.

**Things that buddies make easier**, never needed for the case, and not listed as missing:

- **The lizard** goes into the vent and comes out again somewhere else on the same deck. Behind it a flap stays open, and there lies something that somebody has lost.
- **The pup** smells which of the gray crates in the hold has something in it, and sits down in front of it.
- **Kevin** pushes a pallet with bags aside, and behind it there is a place on the wall where the crew wrote their names on the day they left.
- **The pup and Kevin together:** one finds the crate, the other gets the lid open.

The laboratory and the cabins wait until this is done.

### The thread on Matti's World, changed on 2027-01-01

The old woman's thread (T) used to roll once all the way around the world here, and everybody who tried it took that for a mistake. Since 2027-01-01 it does what it does everywhere else: it leads to the nearest thing on the list that she hasn't done yet. `Round` in `planet/yarn.js` tells `entities/thread.js` how far something is along the ground and where the water is, because the ground turns under her. It knows two secrets and leads to them when she is near: the way into the mountain, and the hollow in the moss where somebody has lain (`Hollow`, at (-262, -34), a tuft of fur the first time). T winds it up again.

Nobody ever says who lay there: it is one of the hints that others go through the portals too. No mark, no entry, no achievement.

### Juno at the round window, built on 2026-12-29

From outside one looks through the round window into the commons, and there stands Juno herself, with one hand on the glass, following the shuttle with her eyes. `space/window.js` draws that room behind the pane into a picture of its own: the walls come from one photograph of the finished commons (`space/data/commons.webp`, taken from the middle of the window), laid onto floor, ceiling and walls so that it shifts when the shuttle moves; the bench, the ring and Juno are real shapes. If the commons change, the photograph has to be taken again. She only waves once they know each other.

### Matti's World seen from the shuttle, built on 2026-12-28

From `space` the ball shows the same regions as the ground does (`planet/hours.js`, `planet/ground.js`): gold at noon, green in the morning, a red first light, a pink evening, a deep blue night. The land below keeps the color one saw while flying toward it.

### What the thread finds on board, built on 2026-12-28

`ship/mitten.js`. While the engines run, T does on board what it does anywhere: the ball rolls to the nearest thing she has not played with, and if that is on another deck, to the hatch. While they rest, the ball floats. It leads round the ring, through the hatch and up or down the shaft into the net with the blankets under the ceiling of the commons, and a very small mitten comes out. It belongs to Juno, who lost it as a baby. Shown to her, it goes over one finger, and from then on it hangs on a nail beside the lowest line of the marks on the pink wall. 2 points for catching it and 2 for bringing it back, and the log has it only once she has it in her mouth (`quiet`). No mark before that, no hint, no achievement.

If she misses it, it falls when the weight comes back and lies there. In her mouth it stays, and she can do everything else meanwhile; if something of the story has to be carried first, it waits. If the thread is cast while somebody needs her, or when the mitten has been found already, the ball only goes round her a few times.

### The tin of tea and the harmonica, changed on 2027-01-02

`ship/company.js` (scenes), `ship/keeps.js` (things), `ship/dig.js` (what the cat does herself), `ship/player.jpg` (the photo, taken in the game).

- **The tin** (pup). He smells it under the pallet with the blue net, gets hold of the string and can't pull it out alone, so he whines and looks at her for up to a minute. "Dig with the pup": five strokes of her paw, and she can leave at any time and come back (the strokes count again from zero once he has given up, `C.dig`). Then it comes out, and the camera stays on the label for three seconds. He carries it up to Renzo himself. After Renzo's line the cook steps to the side, takes the pot out from below the bar and sets it down (`brews`). If he can't, because the engines rest or he has another role, the pot is there as soon as nobody looks, as before.
- **The harmonica** (Kevin). It belongs to the man with the mug. On the back wall of the locker hangs a photo of him playing it, and it stays there, in old saves too ("Look at the photo"). When he has it back he plays at once, whoever sits near looks up, Kevin howls along on the long notes, and he says thank you. On the evening after the light he plays the slow tune and Kevin only listens. From then on she can ask him for a song from the table ("Ask for a song"), and he still plays by himself now and then.
- Notes as before: `co_tin`, `co_tea`, `co_lock`, `co_harp`.

### The ham hock, built on 2027-01-02

`ship/ham.js`. The ham hock from the scale at the Christmas market (LEVEL4.md, *The scale*) is for Renzo, who has cooked the same soup without one for all these years.

- **How one notices that it is missing:** Renzo says so himself, as one of the things he says in turn ("I'd put a smoked ham hock in there if I had one, but we ran out of those a long time ago."). The line is in all his lists, at the stool and elsewhere, on ordinary days, on the evening after the accident and once Matti is back. There is no quest and no marker.
- **With the ham hock in her pockets** the stool at the bar says "Give Renzo the ham hock" (or "the cook", if they have not met). It works at any time while the engines run and nobody has a scene. The engines wait for 75 seconds.
- **The scene:** she lays it on the bar. He asks whether it is real, lifts it to his nose with closed eyes, and then tears run down his cheeks while he says why. He wipes one eye during the first line and the other during the second, and new tears come. In the end he wipes both and laughs, and somebody at the tables asks whether he is all right. She gets the first piece, and he hangs the rest on the hood over the stove. What he says depends on the evening (`SAY.day`, `SAY.late`, `SAY.well`).
- **Afterward, for good:** the ham hock hangs on the hood, the board on the wall says "bean soup with HAM!", and what Renzo and the man at the long table say about dinner changes (`SWAP`: old line, new line; the lines themselves stay in `words.js` and `dinner.js`, so a change there has to be made in `SWAP`, too).
- It is still hers until he has lifted it off the bar. If she hops down before that it is back in her pockets; after that he finishes alone. If the engines rest or the story goes on, everything jumps to how it is afterward.
- Note: `ham_in`. 4 points, once. The tears are narrow strips of wet skin from the eyelid down, with a drop running in each (`Tears`), found from the face of whoever it is, so others could use them, too.

### What only Lint gets to, built on 2026-12-28

`ship/nooks.js`: the small door at the top of the shaft (2 points, Lint alone), and what ticks behind the console on the bridge (1 point, Lint and the lizard, and 1 when the captain has it back). Scenes like those in `company.js`, on the same list. Both can still be seen after a reload.

### The air bubble maker, built on 2026-12-29

A small white ring with a green light on it that drifts below the large round window, level with the white tanks (`src/levels/space/walk.js`). When the letters from Earth are in, Noor asks for it over the radio: one of the air bubble makers is missing, Dario lost it on a spacewalk (note `o_bub`, quest `space:bubble`). Whoever takes it on board may keep it, a card says what it does, and from then on it is in the pockets (`bubble`). She can stop the shuttle anywhere and go outside in the bubble.

The card, the quest and the pockets say that it is for spacewalks and for anywhere else without air. Nobody mentions water, the island or the dive shop. That is for her to think of.

### Her buddies outside, built on 2026-12-29

Whoever is with her comes along when she goes outside, and nobody is ever needed for anything there. The fox pup and Kevin float in the bubble with her, the lizard holds on to her back as always, and the robot flies beside the bubble on thrusters of its own (`src/levels/space/company.js`, `jets.js`).

- **Who floats where** stands in `PLACES` in `company.js`, for the pup, for Kevin and for both. They drift about near their places, turn slowly, paddle now and then and look at things. Each of them is a handful of balls on the bones: balls push each other away, and the skin of the bubble pushes them back in, so nobody goes through anybody.
- **How large the bubble is:** 0.66 m alone, 0.82 with the pup, 0.98 with Kevin, 1.02 with both. Where it is narrow it gets smaller, and below a certain size it is drawn out and they float in a row, rolled up. The tightest is 0.40 alone and 0.46 with company. All of that is in `src/entities/bubble.js`, which the dive at Salt Cay uses as well. Alone in it nothing is different from before.
- **When there is something to see** (`walk.eye`): in front of a window, or at anything else she can click on, they float over to the other side of her, out of the line from the camera, and look at it, too. Where she lies down they curl up beside her (`NAP`).
- **The robot** comes out of a hatch in the side of the shuttle about a second after her. It works out how fast it should be going, and lets gas out in short puffs on the side it wants to get away from. In between it only drifts, so it always goes a little too far and comes back. It keeps clear of walls, of whatever drifts about, of the bubble and of the camera, and follows behind her where there is no room beside her. Nobody hears it out there. Only when its gas hits the skin of the bubble there is a faint hiss inside. Its lamp is the one of the cabin, because one more light would mean new shaders for everything. Once in a while Kevin or the pup looks over at it, says something, and it answers with its lamp.
- **On the pause page** somebody can be called or sent home while she is outside. In a narrow place whoever is called waits until there is room.
- **The orb out there** (`wisp.js`): it goes around the whole bubble a hand's breadth outside the skin, and is mirrored in it. When she flies somewhere it goes ahead in a small circle and lights the way. In front of a window it stays beside it, and where there is no room between the skin and a wall it slips inside for a moment. Once in a while Kevin paddles after it and bumps his nose against the skin, or the pup follows it with its nose and turns head over heels (`tease.js`). For testing: `play('kevin')` and `play('pup')` on `company.tease`.
- **The thread out there** (`yarn.js`): the ball slips out through the skin and drifts off in loops, and the thread stays hanging where it was. It leads to the nearest place outside that isn't done yet, around the ship and not through it. If all that is left is too far away for the bubble, it leads back to the shuttle. T again, and the ball comes back along its thread and winds it up. In the seat both spells do what they did before.

### Reasons to leave the shuttle, begun on 2026-12-29

Places around the ship that are too small for the shuttle and its two arms. Everything about them is in `src/levels/space/outside/`, one file for each, and `index.js` there puts them into the list. None of it is needed for the case, the letters or the portal.

**How it hangs together.** Each place puts what she can do there into `level.outside` (see `walk.js`), its walls into `level.solids`, and its quest into `level.log`. All of their lamps share one light, the one of the beam, because nobody needs the beam while she's outside (`Outside.lamp`). The shapes are in `tools/space/outside.py`; `SET=outside` in front of `build.py` writes them to `src/levels/space/data/outside.bin`, which only holds shapes and uses the surfaces of `space.bin`.

**1. Three frozen outlets** (`vents.js`, 15 points). Eleven quiet seconds after she's back in the seat with the bubble maker, Tomek calls: the ship gets rid of her extra heat through three outlets behind the white tanks, they've frozen shut, and it's too warm in the cabins. She parks below the tanks, goes up between two of them and bats the ice off, two or three times for each outlet. An orange pipe leads from one to the next, behind the tanks. With the third one the pressure comes back: all three blow, and the cloud carries her out backwards into the sun while she looks back at the ship. Tomek thanks her, and somebody from the galley asks whether the oven can go on again. From then on a thin wisp comes out of each outlet.

- She can leave at any time. What's open stays open (`o_ice0`, `o_ice1`, `o_ice2`), also after a reload.
- The lumps she knocks off drift about for a while and slowly get smaller until they're gone. The beam leaves them alone, because otherwise they'd take the click for "Go outside".
- The crystals and the dust (`crystals.js`) read the shadow of the ship, so the cloud lights up where it leaves it.
- **To look at it:** open `/?level=space`, type `game.keep('bubble'); for (const n of ['dish', 'dish_free', 'o_out', 'o_bub', 'o_ice_ask']) game.note(n)` in the console and reload. With `o_ice0` and `o_ice1` as well only the last outlet is left.

**2. The flap under the hull** (`crawl.js`, 12 points). Once the outlets are done and she sits in the seat again, Captain Okoro calls: there's a flap with a yellow ring under the hull that isn't on any of the plans, and it takes the crew half a day to get somebody into a suit. The flap opens with the second pull. Behind it a crawlway goes up and around inside the slanted plates. It's dark, with four old lamps. Blue paw prints on its floor get stronger toward the end, because whoever left them came out of there with wet paint on her paws. At the end there's a small room with a lever next to an orange light. When the light comes on she sees the wall the people signed who built the ship, and an old camera shows it to the crew. The last name is lower than the others and has a paw print next to it: Olive, the cat at the shipyard. She puts her own paw next to it, and it stays there in frost, because her bubble is warm and damp and the wall is cold.

- She can also find the flap by herself. Then the quest begins when it opens.
- Notes: `o_flap_ask`, `o_flap` (open for good), `o_lamp`, `o_paw`.
- It's as wide as the bubble with two friends in it needs: .86 m from the middle at the tightest. `NODES` in `tools/space/outside.py` is the line through its middle. `build.py` also writes `crawl.json`, which the game uses to know where she may fly (`HOLES` in `hull.js`).
- Its light is worked out beforehand from its own lamps (`LAMPS`), the corridor and the room separately, so the room can go on by itself. The sun and the planet don't get in (`shut` in `model.js`).
- "Back into the shuttle" follows the crawlway out first.
- The names are a picture, `tools/space/names.py` paints it.
- **To look at it:** the notes above and `o_ice0`, `o_ice1`, `o_ice2`, `o_ice`, `o_flap_ask`. With `o_flap` and `o_lamp` as well only the print is left.

**3. Knock, knock** (`outside/panes.js`, `outside/behind.js`, quest `space:panes`, 12 points, 3 for each window). The captain asks for it (until 2027-01-01 it was Juno): right after somebody has tapped on her window from the bubble, or later over the radio, once the outlets are done. There are four windows, and at each of them something of its own happens, once with words and after that whenever she knocks again:

- the bridge: it is dark, then the light goes on, and the captain comes and lays a hand on the glass
- the garden, the right one of the tall windows over Juno's: it is fogged up, one only sees a shadow, and then Hana wipes it clear and waves
- the galley: Renzo's jars stand in front of it. He pushes two of them aside, looks out, and knocks back three times with a wooden spoon
- the cabin right under the galley: the curtain stays closed, a light goes on behind it, somebody gets up. It is the man with the mug, who has finally gone to bed

Behind the panes are the real figures from the ship (the small pictures of them), in front of one photograph of each room, as at Juno's window. The photographs (`space/data/bridge.webp`, `garden.webp`, `galley.webp`) were taken from just behind the glass, without people, 100 degrees high, in linear light, scaled so that only the brightest one or two percent are cut off. If one of the rooms changes a lot, its photograph has to be taken again. There is one small scene for all of them, it is only drawn while somebody is at a window, and everything in it is prepared while the level loads.

While she watches, the lens is shifted (`Outside.show`) so that the face is in the middle of the picture and she is at its edge, and the camera comes a little nearer (`Outside.near`). The same is done in the crawlway while the crew reads the names.

### Matti's World: its landscapes, begun on 2026-12-29

The sun stands still over Matti's World, so every part of it has its own time of day, and each is becoming a landscape of its own that one knows by the shape of the ground alone. The shapes are in `planet/forms.js` (`shape` in `ball.js` asks there before it puts in the mountain, the lakes and the level places, so those stay where they are), the colors in `hours.js` and `ground.js`, the low plants in `meadow.js`, trees and stones in `furnish.js`, what floats in the air in `drift.js`. The larger plants come from `tools/planet/plants.py`.

- **Morning, around the shuttle:** soft green terraces, plants with leaves as large as umbrellas, cushions of moss with flowers on them, a stream of springs in stone basins, pollen that rises.
- **Noon:** a dry plain with a riverbed without water, trees with flat crowns and thick trunks, mud towers, straw and thorny rosettes. In the middle of it lie the dunes, with a small water between them.
- **Evening:** wet land by the salt lake, trees that stand on their roots, cotton that comes down. To the right of the lane it turns into a bog about 90 m across: winding ridges of red, yellow and green moss, and between them pools as brown and as still as tea (`bogAt` and `ridges` in `forms.js`, the colors in `ground.js`, what grows and floats there in `bog.js`). The pools are too deep for her, so the ridges are the way through. They are never lower than about 90 cm, which is also what makes them a safe place to come back to after a fall into the water.
- **The cold place:** where it's always night and the big neighbor stands low, about 1050 m ahead of the shuttle, it is freezing cold. White frost lies on the ground, on the rocks and on every plant around there, and in the middle is a frozen pond about 30 m across, with dark water under the ice (`COLD`, `coldAt`, `pond` and `frozen` in `forms.js`; the frost for all materials in `air.js`; the ice in `ice.js`, its picture from `tools/planet/ice.py`). The ice is as clear as glass, with white cracks and rows of bubbles in it, and one looks through it down to the bed. On the far shore the pond has pushed up slabs that one can climb. Around it the frost has drawn large fields in the ground, and feathers grow on the ice and beside it. The ground under the ice is real ground. What everybody walks on is `carry` in `ball.js`, the ice if there is some and the ground otherwise. On the ice paws find little hold, so she slides (`grip()` in `index.js`).
- **Night:** tall pale trees with rings of branches one above the other, flowers that only open there, small lights in the air. At the point farthest from the sun and from the large neighbor it is coldest, and ice needles float in the air.
- **First light:** red moss, thin tall plants like spires, the round stones, fog between the hills.

The rest of the night, and first light, still have the ground they always had. They follow one at a time.

Between two landscapes there is no line: plants of both stand mixed for about 40 m, and the border runs in and out. A lane straight ahead from the shuttle stays smooth, for the walk of the story and for riding.

**Odd places** (`planet/lands.js`, not told to the player). Every landscape hides one odd thing. Nothing leads there: no mark, no line in the list, no hint. With the first one she comes upon, "Odd places" appears in the list with the sentence "Every part of this world has something odd in it. Just look around". Each gives 5 points once, and can be done again as often as she likes.

- *In the morning:* the five basins of the springs, on the slope ahead and to the left of the shuttle, about 65 m away. She can drink at every edge. In the highest one the water rises and sinks all the time.
- *At noon:* the dunes. Whoever runs down the steep side makes the whole slope hum, as large dunes really do.
- *In the evening:* the pieces of moss in the pools float. They give way under her, and if she jumps again just as she lands, they throw her up higher each time, up to about twice her usual jump.
- *On the ice:* it sings when she jumps on it, a high note that falls and comes back from the shore, and a ring of light runs outward. It never breaks.

They are extras. The goal can be reached without them.

**Who lives here** (`planet/waders.js`, "Who lives here" in the list, only after the first find). Every landscape gets an animal of its own. None of them is afraid without a reason, none can be caught or hurt, and at least one of each kind does something together with her. What the smaller ones share (skin, hair, bones, legs that reach the ground, a neck that reaches for something) is in `small.js`, their shapes come from `tools/planet/small.py` into `data/planet_small.bin`, those of the last two from `later.py` into `data/planet_later.bin`. Eight finds, 40 points in all. The sculptures for the smallest ones are made larger than life (`SCALE` in `tools/planet/small.py`) and written down in their real size.

- *In the bog:* a family of five tall birdlike ones with leaf-shaped ears, three grown and two young. They walk slowly through the water and feel for something in the mud with their bills. If she comes running, they take a few long steps to the side and look back. If she sits still near them for some seconds, a young one comes and touches noses with her, and then one of the grown ones finds a lump of old resin in the mud, carries it over and lays it down in front of her. She can bat it away, and it's brought back as often as she likes (5 points the first time). If she walks off, it's picked up again and dropped into the water.
- *In the hills* (`planet/hoppers.js`): six small jumpers, four grown and two young, on the open slope at (72, 4), on the way from the shuttle to the mountain. They're about as large as a hare, with ears like leaves and a coat of small leaves on the back. They nibble, wash their faces, sit up and listen, and go everywhere in leaps. The first one to notice her drums on the ground, and all of them look. If she sits still, up to three of them come closer bit by bit, nose to nose, and then one jumps right over her. If she jumps, everybody within ten meters jumps too, one after the other, and a little higher each time she goes on with it (5 points the first time). After that one of them comes along with her for up to two and a half minutes or 85 m, jumps when she does, and goes home again. If she runs at one, it leaps away or right over her. They also make way for pup, for Kevin and for a rider.
  They keep out of the bodies of the mounts, the traveling herds and the donkeycorn (`#large`, `under` in `hoppers.js`). Each large one counts as a line with a width, made longer in front by what it covers in the next 0.9 seconds. No hopper lands there, and one that sits there hops out to the side it is already on and looks up. The large ones don't take any notice.
- *On the plain* (`planet/diggers.js`): seven diggers, five grown and two young, between the mud towers at (290, -56). They're a little larger than a ground squirrel, with bands along the back and a tail like a fan of leaves that they hold over themselves as a sunshade. There are ten ways down, each a heap of thrown out earth with a hole in the middle (`layBurrows` in `basins.js`; `TOWERS.ways` says where they are and who is in them). They feed, dig, stand up tall and look around. If she runs at them, one whistles and all of them are gone in about a second and a half, each to the nearest free way down. If she sits still, the heads come up again after two seconds, and everybody is out after six to twelve.
  If she stays calm close to a way down for two and a half seconds, one of them comes up with a blue pebble in its mouth and plays hide-and-seek: when she comes close it's gone and comes up somewhere else, four times in all. Then it comes up behind her and lays the pebble in front of her (5 points the first time, "Hide-and-seek"). A few seconds later it fetches the pebble again. She can walk away at any time, and after a rest of 25 seconds they'll play again. Pup, Kevin and a rider are given way to as well.
- *Under the ice* (`planet/below.js`): flat, soft animals that swim with one long fin all around them and carry their own light, fourteen of them, nine on Low. They race along under her when she runs or slides, circle under her when she sits still, and scatter for a moment when she lands hard. Once she has been on the ice for two and a half seconds, one of them comes right up under it, shines brightly and darts about in front of her. She can pounce on it, and it slips away between her paws every time. After the third time all of them race around under her (5 points the first time, note `wild_taps`, from the game that was there before). They used to tap back when she tapped on the ice, but the one at the salt lake does that already, so that was taken out in round 203. A much larger old one keeps to the deep middle. If she sits still for long enough, it comes up slowly to have a look and goes on again.
- *On the way around the world* (`planet/wanderers.js`): two small herds of tall animals, three grown ones with a young one and two grown ones with a young one. They're about 2.4 m at the back and over 3 m with the head up, with pale bars on the flanks and two rows of broad leaves along the neck and back, open in the sun and closed at night. Each herd walks on a ring of its own right around the ball (about 2,070 and 2,240 m, one in each direction), grazes, rests and goes on, whether anybody sees it or not. So they're somewhere else each time. The rings (`planet/ways.js`) keep clear of water, salt, the bog, the slabs, the mountain door, the flat stone and the shuttle; they're worked out by `tools/planet/ways.js`, which runs in the page.
  Nobody rides them. They step aside for whoever comes running, riding or on the donkeycorn, and look back. She can walk under them and beside them; while she walks along they don't stop so soon, and the young one comes to walk beside her for a while. If she sits still within 15 m for three seconds, one comes and bends down to her nose (5 points the first time, "Nose to nose"), and a wave runs through the leaves of the whole herd.
- *Clear ones* (`planet/glints.js`): two groups of nine and eight, as long as a mouse, with six legs, and one can see right through them. One lives near the landing place at (62, -36), the other in the afternoon at (476, 48). In the sun hardly more than their eyes can be seen. As soon as one of them walks into the shade it shines, gold in the middle and violet at the feet, and lights the ground. The graphics card asks the shadow map itself whether they stand in the shade, so any shadow will do. They walk one behind the other, in and out of the shade of the trees. If she runs into the row they scatter and stand still, and the large animals scatter them too. If she sits still for two and a half seconds nearby, they come and stand in her shadow (5 points the first time, "Good company").
- *On three legs* (`planet/tripod.js`): four of them, one young, at noon at (256, -14). In front they're built like antelopes, behind there's a single strong leg in the middle. Walking, one foot after the other goes ahead, left, right, back, and two of the three are always on the ground. Running, the two in front come down almost together, the one behind swings through between them and pushes off, and in between there's no foot on the ground. The feet stay where they were put down. If she runs past, all of them run along on both sides of her ("They run along"). If she sits still, one comes around to the front and bends down to her nose ("Nose to nose"). 5 points for whichever comes first. The young one now and then leaps straight up for no reason.
- *In the flower* (`planet/picker.js`): under a wide tree at (404, 55) stands a flower as large as a hut, and one of its stamens is alive, a small animal on a stalk that never leaves it. Fruit hangs down from the branches on long cords. When she comes near without running, or now and then for nobody, the flower opens, the stalk comes up out of it, and the animal picks three fruits. It lays two of them down in the flower and takes the last one along, and the flower closes over it (5 points for the first fruit she sees it pick, "A long reach"). New fruit grows in half a minute. If she sits close by it leans over and waves. The open flower carries her, and if she sits in it the animal puts a hand on her head. It never closes while she's in it. If she runs right past, it ducks and the petals go up a little. All petals, threads and cords are one shape whose corners are worked out anew for every picture, about 0.8 ms on a fast computer and half as often on Low.
- *In the air* (`planet/flyers.js`): two kinds, each where it's its time of day. On the sunny side a flock of eleven, slender, about 5 m wide, with five pairs of narrow wings one behind the other that beat in a wave from front to back. They circle 20 to 35 m up, a little way off. About every one to two minutes one of them comes down, circles in front of her for 16 to 26 seconds with its shadow on the ground, flies ahead of her if she runs or rides, and goes back up. If she swats at it, it leaves at once.
  On the night side seven broad flat ones that swim through the air with the rim of their bodies, in single file. Each has a thin rim of light, and every seven to eleven seconds a brighter light runs from the first one to the last. If she sits still for four seconds, the row closes to a ring in the sky ahead of her. If she jumps, the light starts at the one nearest to her and runs to both ends.
  No text, no points. Each kind is one instanced shape (570 and 1,408 triangles an animal, the same on Low) and the wings are moved by the graphics card. A flock isn't updated at all while its side of the world is out of sight. They're hidden in the cavern and from high up, and they're silent there and while everything is quiet in the story.

`lit()` in `planet/air.js` keeps every pixel of this world below a brightness of 12 (`MOST`). At the edges of very thin triangles multisampling can come up with values in the thousands, and the bloom then made a colored flash out of a single pixel for one frame. The small animals are sculpted by `tools/planet/small.py`.

**Falling in again and again:** if she falls into the water several times within four seconds of each other, she is put back a bit further along the way she came each time, up to nine meters (`#fell` in `index.js`). `water.ripple` says 'again' then, so that the line about cats and water comes up only the first time (`splash` in `core/game.js`).

### Matti's map in the menu, built on 2027-01-02

`src/levels/planet/worldmap.js` and `worldmap.css`. When she has found Matti the first time he gives her a copy of his map (note `map_have`). From then on the menu has a page *Map* on Matti's World (B), and the quests have *Show on the map*. Whoever found him before this was built gets it the next time she is down there.

- **It is a ball.** The land is made from the same heights as the world itself, drawn 1.5 times as high, a little of it in every picture, so nobody waits for it. She turns it with the mouse, with W A S D or with the arrows, and comes closer with the wheel, with two fingers or with + and -. The closer she is the more she looks from the side, so that what stands there can be seen. *Where am I?* turns it to her.
- **At first** it is ink on paper, with the shape of the land and his nine places, each with his guess and a question mark.
- **Each place she visits for *An unfinished map*** gets its real name, a small drawing of what stands there (from the real shapes, 3.6 times as large) and the colors of the land for 92 m around it. That happens before her eyes the next time she opens it.
- **When the map is finished** (`map_name`) all of it is in color and the parts of the world have names.
- **What she finds by herself** (springs, humming sand, floating moss, singing ice, small volcanoes, caverns, and the donkeycorn if she has it) is on it once she has found it, never before. More of these go into `FOUND`.
- **A click** puts a pin there, also on a place or a name, and the way is a row of dots on the map and a mark in the world until she arrives (`Aim`, `settings.ball`). A pin in a lake moves to the nearest shore.
- **Cost:** nothing while the page is closed. 3 ms per picture while it turns, and nothing is drawn while nothing moves.

### The caverns, built on 2026-12-29

Inside the mountain there is a hollow, and nothing says so before she has been in it (`planet/under.js`: no activity, no line in the list, nothing in the compass). The way in is an opening low on the side of the mountain. Since 2027-01-01 bunches of crystals stand on the slope, small ones near the top and larger ones toward the opening, and two of them on both sides of it (`gleam` in `furnish.js`), so that one finds it from above and from below. `cave.js` holds the plan, `cave.worker.js` works out the walls and the light on them beside the page as soon as she comes near, `cavern.js` is the place itself. The song for it is in `songs.js`.

- **The hall**, with daylight from a gap in the roof, **the blue chamber, the violet chamber, the green pool**, and one more part that the plan calls hidden: no name, no mark, no light.
- **Five crystals ring** when she touches them (`chimes.js`). After a few tries the chamber plays some notes itself, and she can tap the same ones, three times, each a little longer. The music goes quiet for that. The light shows the notes as well, so it can be done without sound.
- **A round clear crystal** (`lens.js`) lies in the violet chamber and can be pushed downhill to the hall, where it throws colored spots all over the walls.
- **Fish that shine** (`fish.js`) come to her if she sits still at the pool. If she paws at the water they are gone. Now and then one lands on the gravel and flops back into the water, every time.
- **Small gliders** (`gliders.js`) sleep under the roof. One or two let go when she comes by, go around her and return. She can't catch them.
- **The spell** (`script.js`) is on the wall of the hidden part. See "The orb".

The caverns are extras too: neither the story nor the goal need them.

### How much is drawn on Matti's World

The cat's own coat is about 640,000 triangles in Photo, everything else together should stay below a million. What helps, so that nobody takes it out by accident:

- Low plants are drawn in patches of 8 m, and nearer than 15 m in quarters of those (`SPLIT` in `meadow.js`). Four shapes for each kind, from all leaves down to every second one of a far one.
- Things out of sight are left out (`#out` in `things.js`), except those whose shadow may fall into the picture.
- In the water everything has its simpler shape (`plain` in `things.js`), and the coats of the cat and her buddies are missing, except on the salt.
- From 31 m on the shuttle is a shape with a sixth of its triangles, made when the scene loads (`coarse` in `things.js`). If the shuttle changes, this follows by itself.
- The flowers in her own tracks are drawn in rows of 40, only within 62 m. Whoever digs in one place leaves only one print there; before, the prints on top of each other turned black.

**4. The old probe** (`outside/probe.js`, shapes in `tools/space/probe.py`, quest `space:probe`, 12 points). Far out, a little to the right of the planet as seen from the ship. It was sent ahead to take pictures of the planet, and one day it went quiet. Nobody has ever been on board. The opening is 1.84 m wide and the shuttle more than 3, so the shuttle waits outside.

- Noor calls once the crawlway or the windows are done, or after five quiet minutes. Whoever finds it alone hears another line from her instead.
- Inside a plug has come loose and drifts on its cable. The first push slips off, the second one goes in, and the lamps come on. Then the camera on top needs a paw as well: three strokes, and the frost is gone. From then on the camera follows her when she is near.
- Noor gets all the old pictures. The last one is gray and fuzzy, and she doesn't know what it shows. Nobody explains it, here or later.
- In the back, behind the ring, there is something to lie down on. No points, no mark, no entry, no word about it from anybody: it belongs to the hints that others go through the portals too, like the hollow in "The thread around Matti's World". From there one sees the ship in the middle of the opening, so its position and how it lies in space belong together (`LIE`).
- While the shuttle is near it, the shadows of the sun are those of the probe (`shade` in `outside/index.js`, `#shine` in `space/index.js`).

Lying down out here is `rest` in `outside/hand.js`: it puts the bubble where her paws touch the ground, and whoever is in there with her curls up beside her.

**5. Two places to lie down outside** (`outside/rests.js`, quiet entry `space:rest`, 4 points, 2 for each place). Nobody asks for it and there is no reward beyond the points and what the bridge says about it the first time (only if the radio is free).

- `o_roof`: a padded mat, strapped down on top of the ship right above the bridge (`mat()` in `tools/space/outside.py`). It lies in the sun, and from there she sees the planet, Matti's World, the sun of home and the old probe. The first idea was the big dish. It points almost level at the sun of home and lies in the shade, and a camera behind her would have been inside the metal.
- `o_box`: Olive's box with the blanket, in the room with the names, just as long as a cat who sleeps in it. There's no room in there for her friends, so they lie on the floor at the two ends (`beds`, used in `company.js` instead of `NAP`). It only counts once the crawlway is done. Its reach is small (0.92), because the way out of the room is close by, and with a larger one a click meant for the way home put her to bed instead.
- She lies until a key is pressed or the mouse is clicked. `ends` in `outside/hand.js` decides that for everything out here that takes over from her: a key ends it at once, a click one picture later. Otherwise the same click goes on to the bubble and sends her home.

### Out on the dive boat, built on 2026-12-28

This part plays on Salt Cay, not on the ship. It is described here because it only opens with something that she brings back from out there, and so it goes on the website together with the ship and not before. The shop, the man, his boat at the dock and Willy's Place are in the public level already. There he says that he would love to take her out, and that he has nothing that lets a cat breathe under water. That is all anybody gets to read.

`src/levels/beach/dive/trip.js` is the story, `ride.js` the way out and back, `wake.js` the white water, `crew.js` what her buddies do on board, `site.js` the place under the boat, `life.js` who lives there, and `spots.js` where she can go under by herself afterwards. The world below is in `dive.js` and the files it loads. The boat itself is `src/levels/beach/town/diveboat.js`. **That file is public.** Nothing in it, not even a name or a comment, may say what the boat is for later.

- **When:** she has the bubble maker (`bubble` in her pockets) and sits down beside him at the shop. He sees it, she shows him, and he goes ahead to his boat at the end of Deane's Dock. From then on it is in the log as *Out on the dive boat*. Whether she has the bubble maker is asked once, while the level loads; without it none of these files is even fetched.
- **What happens.** She hops on, and he casts off (about 35 seconds; a click skips the ride after the first three). On the way he tells her to look back at the town, and looks over his shoulder himself. At the reef he says that there is an old anchor at the end of his line and that he has lost a yellow glove down there. She leaps off the roof into the water in her bubble, looks around for as long as she likes, and Space brings her up to the boat from wherever she is. She can dive again as often as she wants. Then it goes back to the dock, and he thanks her.
- **The glove** lies beside the anchor. She takes it, it floats along in the bubble, and he gets it back (6 points). It is not needed for anything. If she leaves it, it lies there the next time.
- **Points:** 14 for the first trip on which she has been under water, 3 for every later one, 6 for the glove, 3 each for the squid and the moray the first time. If she goes back without having dived there is nothing, and he says that he'll be there another time.
- **Afterwards** he takes her out again whenever she comes to the boat, without the talk at the shop. She can also go under by herself (*Go under*): at the end of the dock, at the steps on its side, and at the water's edge in front of the town. The anchor and what lives there are only there when she has come with the boat.
- **What he answers to.** If she meows, he says something, at most every seven seconds and never while he is talking anyway. When she leaps, and when she is back, he waves. After a dive he strokes her back now and then, and she purrs. He asks about one thing that she has seen on this dive: the whales, the turtle, the plane, the squid, the moray, the eels or the cleaners.
- **Her buddies** ride on the front of the roof, stand at the rail while she is under water, and wait beside her at the dock. Out there the ground moves, so `crew.js` puts them in their places and they do not walk by themselves.
- **Who lives at the anchor:** Christmas tree worms on two coral heads (they snap shut when she comes close, and come out again), a green moray under the ballast stones, yellowhead jawfish over their holes in the sand, Caribbean reef squid that look at her and change color, grunts, squirrelfish, damselfish and bar jacks. On the iron grow corals, sponges, sea fans and algae. All of them belong to the reefs of these islands. Whoever is shy hides, swims off and comes back.
- **She can leave at any moment**: with Space, over the map, or by closing the page. Then the boat lies at the dock again, he sits there, her buddies are with her, and the log and the other quests are as they were. If she leaves during his thanks, she has the points for the trip anyway. Only a reload in just that moment loses them, and then the trip counts as not yet made.
- **After a reload** it goes on from the last of these notes: `divers` she has met him, `trip0` he has gone ahead to the boat, `trip` the first trip is done and she can go under by herself, `glove` he has his glove back, `s_squid` and `s_moray` she has seen them. In the middle of a trip she begins again at the dock.

**What has to stay like this:**

- No hint, anywhere, that one can dive here, or what one needs for it or where that comes from. He does not know either, and he does not ask. Everything about it in the log and in the list of things to do appears only when she can do it.
- No wreck in which somebody died. HMS Endymion is out there in reality, and a man drowned on her, so she is neither shown nor named. The anchor is one that a salt ship had to leave behind. There is no stranded boat, above or under water.
- The man has no name, and neither he nor the shop looks like anybody in the photographs. No name of a diving school, and nothing on the boat but *Salt Cay Divers*.
- She catches nothing and hurts nothing down there.

**For whoever changes something:**

- *It is built while she walks.* The world below is made in small pieces of a few milliseconds per picture (`pace.js`), from the moment he has said that they will go, or when she comes near the boat later on. In long loops use `const r = rest(); if (r) await r;`. What is new under water has to be in the group of the site before `warm()` runs, or the picture stops for a moment when it is first seen.
- *The white water along the hull* writes depth. If it does not, the pass for the soft shadows in Photo mode draws a dark dotted line where the hull meets the sea.
- *Everything on the boat* is in its own measures: x to the left, y from the water, z to the bow. `boat.world()` and `boat.local()` change from one to the other.
- *Quality low* has four squid, two jawfish and 240 drops at the bow, instead of five, four and 1100.
- *When you touch `diveboat.js`*, test the leaps onto the roof and down from it again, sprinting, at low, middle and high tide: she must not end up in the water beside the dock.

**To look at it:** open `/?level=beach`, start it, type `game.keep('bubble'); game.note('divers')` in the console, reload (the level only asks for the bubble maker while it loads), and go to the shop. With `game.note('trip0')` as well he is already on his boat, and with `game.note('trip')` it is a later trip, and she can go under by herself. Unlike the `story=` addresses of the ship **this is saved**, so do it in a browser profile of its own and not where somebody is playing.

**When it goes on the website:** the lines about it are in the list at the end of this file. After that, look in the finished build whether the files from `dive/data` are there and load under `/cat/`, and make the whole trip once, in Safari as well. So far it has only been tested in Chrome on Windows.

### Large animals under water, built on 2027-01-02

Three files in `src/levels/beach/dive/`: `whales.js`, `pod.js` and `more.js`. All of them are there wherever she goes under, at the dock or at the boat.

- **The whales come to her** (`whales.js`). Before, they only showed up after she had swum 48 m out, then 30 to 60 m away in the haze and for less than a minute, and hardly anybody ever saw them. Now the mother and her calf lie in the deep water right behind the edge of the reef (x about 10) from the start, and whoever swims out finds them there at any time. If she hasn't after two and a half minutes, they go by 7 to 8 m in front of her, wherever she is. The mother rises for a breath now and then, and turns an eye to whoever is beside her. The calf comes over and circles her, once in the first pass and again later. If the cat stays far away they come round once more after more than four minutes. `far()` keeps the bubble and the camera out of them. With the boat there she passes 13 m away instead, so that she doesn't swim through the line to the anchor, and the dolphins and the calf keep clear of the hull (`aside()` in `pod.js`).
- **Six bottlenose dolphins** (`pod.js`; four on Low) come about forty seconds after she has gone under and stay for about a minute, then swim off and come back after two minutes at the earliest. If she meows they come at once; nothing in the game says so. They circle her, one after the other goes up to breathe, and what they do depends on her. When she is fast they race beside her and cross in front of her; when she holds still one of them hangs in front of her, nods and looks at her.
- **They take turns** (`turns.js`, build 218). Justin found that there were too many animals at once, right after diving in. So the first 35 seconds are quiet, whales and dolphins never come to her at the same time, there are at least 40 seconds between two visits, and nobody new comes while she is at one of the quests. The dolphins leave when she swims out to the whales, unless she has called them. Anything new and large has to fit into these turns.
- **Playing with them:** *Play with the dolphins* appears when one is near, but not while the mother whale is close. Then she is the ball: five of them stand in a ring and pass her from nose to nose, seven times, and the last one sends her up to the surface. It takes about twelve seconds. Space ends it at any moment.
- **`more.js`:** four spotted eagle rays in a loose line (three on Low), two nurse sharks asleep on the sand that swim off and lie down somewhere else when she comes too near, a green turtle, a grouper that comes along with her for a while, and a school of silver fish that parts in front of her and in front of the whale.
- **Points:** `ddolphin` 20 in all, `dbig` 12 (3 for each of the four, once), `dcalf` as before, with 5 for the first sight of them.
- **Where the models come from:** the dolphin, the green turtle and the grouper from Sketchfab (see `dive/data/LICENSE.txt`), the eagle ray and the nurse shark are built by `tools/dive/big.py`, which also turns, paints and shrinks the others.
- **Is it true to the place?** Bottlenose dolphins, humpbacks from January to April, eagle rays, nurse sharks, green turtles and groupers are all named by people who dive at Salt Cay and Grand Turk. That it is a *black* grouper, and that the silver fish are bigeye scad, comes from where they live in general. No page names them for Salt Cay, and the game only says "a grouper".
- **Cost:** 0.1 ms per picture on High at 1600 x 900. In the first 45 seconds no picture took longer than 15 ms. New kinds have to be in the list in `Dive.warm()`, or the picture stops when they are first seen.

### Two quests under water, built on 2027-01-02

Both begin by themselves when she comes across them down there, and the list (`begun.js`) doesn't know of them before. Both can be left at any moment, and what she has done so far stays.

- **The turtle and the rope** (`knot.js`, `dq_knot`, notes `kn0` begun, `kn` done, `kn_r` she has held on to the turtle). An old rope is wound round three barrel sponges on the sand in front of the reef, and the green turtle sits at the far end with a loop round its flipper. She takes the end with the float on it and swims round the sponges, each of them the other way than the rope goes. Going the wrong way winds it up further, and it is only so long. `Line` works the rope out as seen from above, without a browser if need be. Once it is off all three she takes the loop off the flipper (20 points), the turtle swims once round her, and the rope goes along in her bubble, rolled up. From then on she may hold on to the turtle whenever she meets it: it takes her over the reef, past the edge and up for air on a fixed way (`TOUR`), until a key is pressed (6 points the first time, 3 later).
- **The calf that wants to jump** (`leap.js`, `dq_leap`, notes `lp0` begun, `lp1`, `lp2`, `leap` done). Near the resting whales she sees the calf swim up to the surface and get only its nose out. *Go down with the calf*: it swims down ahead of her to 32 m and waits for her, and then they go up. As long as she is within about 5 m of it both of them get faster, and without her it stays slow and nothing is counted (it says why). The first time it gets half out of the water, the second time all the way, and the third time both of them jump, and for four seconds one sees it from above with the island behind them (4, 4 and 20 points, later 4 each time).
- **The rope** stays with her (`rope` in her pockets, `#pack` in `knot.js`) and is good for something on the farm, see "Adrift" in [LEVEL3.md](LEVEL3.md).
- **Out of the water and back** (`Dive.above`, `#fly`): the sea is put away and the island is set up again for these seconds, without ending the dive or the trip with the boat. Whatever is shown there needs `begin`, `step`, `film` and `end`, see `Air` in `leap.js`. What `Air` needs is prepared together with the rest of the place (`Leap.ready`), or the first picture would stop.
- While she is busy with one of the two, the dolphins keep farther off and out of the line between her and the camera, and don't ask whether she wants to play (`pod.busy`).
- The corner at the top left shows the quest she is at (`#tasks`).

### Somebody in front of a hole, built on 2027-01-02

An octopus sits in front of a few blocks of old coral on the sand between the reef and the wreck (`octopus.js`, note `oc`), in the colors of the stone, with the shells of what it has eaten round it. It does nothing by itself and comes to nobody. If the bubble stays still beside it for two seconds, it turns pale and then takes on the colors of the cat in there, patches for Cali and stripes for Tabby (5 points once). Whoever bumps into it gets a cloud of ink, and it stays in its hole for three quarters of a minute. There is no mark and no hint. Caribbean reef octopuses live on the reefs of these islands and change their color within a second. That one would copy a cat is invented.

### Below the edge of the reef, built on 2027-01-02

Justin's wish: with the orb from the crystal caves she can go deeper where the reef drops off, and without it the game says "Too dark to continue". The files are in `src/levels/beach/dive/`.

- **The limit** (`deep.js`): at 36 m she goes no further without light, and the hint comes at most every seven seconds. With the orb burning (G works under water as well) it circles her bubble, lights what is near, and the way is open down to the mud at 66 to 72 m. If she puts it out down there she drifts up slowly until it burns again.
- **Loading:** nothing of this is fetched before somebody is under water who has the orb. Then it is made in small pieces while she is still up at the reef.
- **Who lives there** (`deeplife.js`, models by `tools/dive/deep.py`): two dumbo octopuses, giant isopods that roll up and can be pushed about, tripod fish on their stilts, crown jellies, a siphonophore that is one long glowing chain, a sixgill shark that passes slowly, and lanternfish. All of them are found in the deep water of the Atlantic and the Caribbean, most of them much deeper than here: the whole wall is shortened. Two points for the first sight of each (`ddeep`, 24 in all, notes `ds_*`).
- **The fish without a light** (`lure.js`, quest `dq_lure`, notes `al0` met, `al` lit, `al2` home; `dlure`, 20 points). An anglerfish whose lamp has gone out. The light in such a lamp is made by bacteria, and a cloud of them glows some distance away. It follows the orb, slowly: whoever rushes or puts the orb out loses it. When the lamp burns again the fish leads her home. Until she has met it, something lights up round it every few seconds, so that it can be found.
- **Tern 3** (`tern3.js`, note `tern3`, 10 points). A third shuttle, the same as the other two, half sunk in the mud. When she sees it the game says "This shouldn't be here!". It is the real model from `levels/space`, with another number and mud on it. A lamp on its back still blinks twice and pauses. Nobody explains it. After the story Juno says that her parents disappeared on it, see [MYSTERY.md](MYSTERY.md).
- In the lists and among the activities all of it only shows up once she has been down there (note `deep`).
- Whales, dolphins and their quests stay out of the corner and off the markers while she is down in the dark (`#tasks` in `dive.js`).

### Places to curl up, built on 2026-12-29

As in every level (`src/levels/naps.js`), there are places to lie down until she purrs, and a quest that keeps track of them.

- **On the ship, eleven** (`ship/beds.js`): the open box and the flat one up high in the hold, the nest in the apple tree, the captain's cushion, the bench under the round window, the blue sofa, the folded blanket on the warm cabinet on the bridge, the bench under the big window, the blanket on the warm pipes in the engine room, Juno's tent in the cabins and the warm computer in the laboratory. The last three only count once those decks are open. **No points for them.** Nobody asks her to lie down while the captain has a question, and not from the alarm until the engines run again.
- **On Matti's World, six** (`planet/beds.js`): a fallen leaf near the shuttle, the flat grass where a large animal slept, a hollow in the moss beside the arch, a dry one of the warm stones, petals under the tall trees, and half a round stone. Two points each and four for the last one. They are things like the rocks, so she stands on what is drawn. The place where somebody else has lain (see the thread) is on no list: it is a surprise.

### Thirteen days, all seven scenes built on 2026-12-29

The story of the two in the cargo hold. The whole script is in LOVESTORY.md, the code is in `love.js` (scene 1 and everything that goes on between the scenes), `strap.js` (scene 2), `again.js` (scene 3), `soup.js` (scene 4), `twenty.js` (scenes 5 and 6), `song.js` (scene 7), `stays.js` (what stays afterwards) and `pair.js` (where the two of them stand, walk, reach and look, for all scenes). Addresses for testing: `?level=ship&story=love1` to `love7`, `love5b`, where he is in the airlock already and she has the key, and `love8`, where all of it is over.

- Quest "Thirteen days", without points. It stays open between the scenes and says what comes next, or that there is nothing to do right now. It is finished with the cogwheel in scene 7.
- If another quest begins while this one has nothing to do, that one gets the marker and keeps it, also during its own scenes, where it has no place. `love.js` clears `log.back` for that.
- It is offered once the cat has been on the bridge and has heard both of them talk, before the accident or after the case. In between it isn't. If the accident begins while she has the tape or the pencil in her mouth, it goes back to where it came from, and she gets the tape again after the case.
- Notes: `lv_call`, `lv_yes`, `lv_tape`, `lv_pencil`, `lv1`. Every scene can be left with the space bar. If she leaves while his hand is at Noor's ear, the two of them finish the scene without her.
- What stays: the smear of oil on Noor's right cheek (drawn in the shader of her head, not a texture), and the looks across the hold.
- Both of them play a part (`acts`) while a scene lasts. What a hand does is given in the frame of the figure, and what touches her head in the frame of her head, so it follows when she moves.

Scene 2, `strap.js`:

- After scene 1 she gets her ladder ready at the rack, about 20 seconds later and only while nobody is looking. Then it begins with the next rest of the engines, if the cat is in the cargo hold. The button next to the hatch asks for a rest. If the cat is carrying something, it doesn't begin, and the quest says why. Note: `lv2`.
- Once she has the strap in her mouth the clock runs evenly slower, 23 seconds in all (`GRACE`), so that nobody has to hurry. It isn't mentioned anywhere, and the ring with the seconds goes away as soon as she has it.
- Until Noor has the strap the player floats about freely and the lines go on by themselves. From then on it is a scene like all the others, with the space bar to leave.
- Without the strap Dario pushes the bags under her before the weight comes back. She is fine, and it begins again with the next rest. This is also what happens if the player doesn't want to help.
- If she leaves, the two of them finish it without her, wherever they are at that moment. If the accident begins meanwhile, `#stops` puts them back on the floor and at their places.
- Their heads touch because the outlines of both faces were measured (`FACE`, `#touch`). If one of the heads is changed, measure them again.
- Her ponytail floats in the shader (`floats`), only while there is no weight.
- After scene 1 the pencil sits 6 cm further back behind her ear (`wears`), or it would touch his face here. The oil goes away after scene 2, once nobody is looking at her.

Scene 3, `again.js`:

- About 20 seconds after scene 2, and only while nobody is looking, Noor sits down on two bags next to the rack. The small parts cabinet and the boxes with the shiny lid appear at the end of the rack at the same time. All of it goes away again unseen after the scene. If the engines rest meanwhile, the quest says to wait.
- Notes: `lv_told`, `lv_box`, `lv_cog`, `lv3`. If she leaves in the middle, the two of them go on with the line where she left (`#tells`). If she leaves while the three notes play, the scene counts as played.
- An invisible box lies on Noor's lap while the cat is there (`walls[3]`), because the cat's body follows the ground under it. When she hops down, Noor's own collider is off until the cat is clear of her.
- The lid is a real mirror: a second camera behind it draws into a small picture (`draw`, called from `below` in index.js), only during that scene. The cat isn't drawn in it. The lid hangs too high for her, and her fur would be most of the work.
- The music box has a cylinder, a comb and a crank that turn. The cogwheel sits on its axle after the scene. Three notes (`SONG`: A5, F sharp 6, E6), the start of the song for scene 7.
- If the accident begins meanwhile, `#stops` puts everything away and it goes on after the case where Dario asks for the cogwheel.
- The bags on the floor, the ladder, the strap and its clip are loose pieces from `loose.py` in `ship.bin`.

Scene 4, `soup.js`:

- The only scene in the middle of the case. It is open (`open`) from `case_three` until the captain calls everybody to the table, for whoever has played scene 3 before the accident. Noor gets her bowl while nobody is looking, and her list hangs on the rack meanwhile. It waits while Dario is needed for *How?* or for what rattles, and it never makes them wait longer than 45 seconds.
- Whoever has not seen it by the time the captain calls doesn't see it anymore, and the quest says nothing about it. After the case it goes on with scene 5.
- Notes: `lv_soup` she has agreed to come along, `lv4` it is over. If she leaves during the talk, the two of them stand there and wait, and she hears the rest from that line on. After 45 seconds Noor takes the bowl back to the rack, and it can begin again from there. From the moment their fingers touch it goes on without the cat and counts as played.
- If Dario is needed, if the engines rest or if everybody goes upstairs, `#stops` or `#returns` puts everything back where it belongs, unseen where possible.
- The small drawer shuts almost flush now (`TILL`, `PULL` in again.js), so that the key fits into its lock. The key is in his pocket, a loose piece like the others (`key` in `loose.py`). The bowl, the soup and the spoon are the ones from dinner. The steam is a small plane with a shader and is gone 14 seconds after she has left him alone with it.
- The camera in front of the bench stands between the bench and the board with the tools, 94 cm from the two of them, with a wider angle (`fov`). Two of the shots are only there so that it doesn't go through the board on its way.

Scenes 5 and 6, `twenty.js`, with the suit and the room behind the vent in `suit.js`:

- Open (`open`) after `card` and once *What rattles* is finished (`lint.n` 7). `set` says where the two of them are (door, key, goes, gone, bench, runs, stuck, after), `stage` what the cat is in the middle of. Notes: `lv_key`, `lv5`, `lv6`. After a reload it goes on from the last of them.
- The suit is a second picture for his clothes (`suits` in `tools/ship/people.py`, `bench_suit_c.avif`), with collar, pack and helmet as separate pieces that follow his spine and neck (`wear` in figure.js).
- The hatch is the one from `lock.js`, now with a window one can look through (`eye`), a gap for the air vent (`holes`), and it can give way a little (`give`). Two of them can exist at the same airlock, this one and the one of the farewell.
- The narrow room behind the wall is only there while she is in it (`#shows`), and Lint's old duct is hidden meanwhile. It has its own light in its shader. `level.lamp` has to be off in there, or she is far too bright.
- He always has air: under one minute it goes back to four (`MORE`).
- During the kiss he comes as near as their mouths are (`#touches`), at most 6 cm to the side. Both look past each other at a fixed point, because he drifts away sideways if his eyes follow hers at that distance.
- The rest of the engines waits while she is near and something goes on.

Scene 7, `song.js`:

- Once the two of them are back at work after scene 6, the quest steps back and another one gets the marker (`#backs`). They get everything ready after 75 seconds, 40 of them away from the hold, or after four minutes in any case, and only while nobody looks. Then Dario calls the cat over the intercom and the quest is back. After a reload they are ready at once.
- `set` says where it is (stage, song, gift, after), `stage` what goes on right now. Notes: `lv_song` they have danced to the end, `lv7` she has the cogwheel. After a reload it begins at the crank, or at the cogwheel.
- One click turns the crank for 2.4 seconds, so single clicks on a trackpad are enough, and holding the button or E down works as well. The song runs as fast as the crank, and the steps belong to the song.
- The song is 53 seconds long. The engines rest after its first third. If she turns slowly, the rest waits for the end of the song (`hold`), and Noor and Dario say why: Tomek is listening.
- In the rest the lamp and the music box are held by tape. A mug, a screwdriver, a roll of tape, the strings of her hood and her hair float, and so do the Christmas lights if they have been found.
- If she leaves, the two of them come down when the engines are back on, and wait for her where they stand. If she leaves during the kiss they finish it alone, and he has the cogwheel for her afterwards.
- The light in the hold is lower meanwhile (`level.mood.hold` 3 in picture.js). `level.wings` are the places where her buddies float, out of the picture.
- The two real strings of the hood are added to Noor's sweatshirt in `strings` (strap.js), and the painted ones are covered in the shader.

What stays, `stays.js`:

- A stool, bolted down in front of his workbench. Noor sits there with her list for two or three minutes, and then she is at her rack again for a while. She changes over only while nobody looks, and not while somebody needs one of them.
- The pencil goes back and forth. The first time that the cat is near, Noor counts to sixty (note `lv_all`).
- The music box stands on the workbench next to the vise. On the bench the cat can turn it, one bar with every click.
- Two lines over the radio on Matti's World, once (`#chairs` in planet/story.js, note `map_two`). The radio there has no voice for Dario yet, so story.js makes the sound of it.

## More of the ship, once Matti is home

Nothing on board was new when she came back, and the meter could nearly be filled before she had left. So the goal is higher now, and decks that were closed until then open one after the other as soon as Matti sits in the commons (`hom_done`). The engine room is the first, the cabins are the second and the laboratory is the third (all on December 31, 2026).

### The engine room, built on 2026-12-31

- **How it opens.** The captain says over the loudspeaker that the cat may go wherever she likes now, and that the engine room is unlocked. Then the man in the engine room says that he is the only one who hasn't met her, and that the lift goes all the way. That is the quest *The engine room*. With more than three decks open the lift asks where to.
- **What it is.** The lowest deck. The drive is a ring that goes all the way round the ship, wrapped in insulation, with copper coils that glow blue through the gaps. In front of it stands the table with the lever and the dials, and round about three boilers of polished copper, a workbench with bins, an easy chair, a lamp on a crate and a shelf with books. It is warm and a little untidy, somebody lives here. A tune is hummed now and then.
- **Tomek** (`tomek.js`), 44, runs the engines. He can never leave the lever for long, so he has only ever talked to people through the intercom. He is friendly, a little lonely, and knows every noise in the room.
- **The lever** (9 points). She may lean on it herself: off, and on again.
- ***Eight lost parts*** (18 points, `parts.js`). The ring is a magnet while it runs. The parts only come off when it rests, and then he has to stay at the lever. So she floats round the room and pushes each of them, and it flies into its bin above the workbench.
- ***Startle Tomek*** (24 points, 8 each). Nothing surprises him anymore, and he misses it. There are three ways: a tap on the leg from behind, without having run in the last seconds; the little steam engine on the workbench, which whistles; and his head, from above, while everything floats.
- **Also there:** the small window in the ring (3), the steam engine (3), and a place to lie down on the warm pipes.
- **Files.** `engines.js` (the room and what opens it), `tomek.js`, `parts.js`, `below.js` (where things stand, from `engines.json`), and `later.js`, which loads a deck of its own when it opens. The next decks use that too: `"later": true` in `plan.json`, shapes in `<key>.bin`, light in `light_<key>.avif` and `rail_<key>.avif`.

## Not decided yet

- Where does the portal lead after this?
- Tabby gets a quarter more for everything. So that she doesn't fill the meter on board either, everything on board together has to stay below 510 points, also with the cabins and the laboratory (about 507 now): 510 and a quarter is still less than the goal of 650.
- Is there a moment when the engines stop and it was not planned?

## The orb, built on 2026-12-29

The second spell, on G (on a gamepad: left on the cross). It is written on a wall in the caverns of Matti's World, and from then on it works in every level. A ball of light goes around her at the height of her shoulders, `src/entities/orb.js`. G again, and it goes out. It stays on when she goes to another level.

- **Where it goes.** 0.66 m around her, wider when she rides. It goes over whatever is in the way, above her back where there is a wall right beside her, and waits in front of her where there is no room for that either. It never touches the ceiling. It goes out by itself in scenes, in the reverie, in the shuttle, under water, in the white, and on everything with a view of its own, and comes back afterward. A level can say so itself with `noOrb`. Outside in the bubble it finds its way by itself (`level.wisp`), see "Her buddies outside".
- **Its light** is none of the lights of three.js and throws no shadow. `src/world/lamp.js` adds one small moving lamp to every material, worked out per pixel on top of the light the level has, saved or not. Walls hold it back: 64 times around it feels how far the next one is, and the shaders read that from a small picture. By day in the open only a third of it is left. Shaders only know of it if she has the orb when the level is loaded, so nothing changes for anybody else.
- **The caverns** light themselves with it: `level.orb(pos, strength, color)` says true as long as they do.
- **`game.orbit(from)`**: the first time it comes out of `from` and flies to her.
- **Kevin** runs after it once in a while, jumps for it twice, sits down and is just as happy. **The fox pup** jumps up, is carried around her for about six seconds and jumps off. One or the other after 65 to 115 seconds of standing about or strolling, never while somebody is busy. For testing: `game.orb.play('kevin')`, `game.orb.play('pup')`.

## On the website

The ship is Level 5 for everybody who steps through the portal of the Christmas market. The reverie, the space outside and Matti's World belong to it (`PARTS` in `src/levels/index.js`), and `DRAFTS` is for the next unfinished level.

- The robot, the bubble maker and diving at Salt Cay came with it. The game itself never hints at diving.
- Only the test server has `window.game`, the cat of one's own (`src/studio`), KeyO in the Alps, KeyN on Salt Cay and `?all` in the reverie.
- The songs and the makers of the diving models are on the Credits page. A song or model from somewhere she may not have found yet has a `SECRET`, and shows up after she has been there.
- The portal on Matti's World shows the page about ideas, because Level 6 does not exist yet.
- When a new version goes online while somebody plays, `vite:preloadError` in `src/main.js` saves and opens the same level again.
- Before a release: start every level once in the finished build, on Low and in Photo, and play the whole story through once.

## What follows what (checked December 31, 2026)

- **On board to outside:** card, empty chair on the bridge, TERN 2, GET HER READY, green lamp, one click at the hatch in the cargo hold.
- **Outside to Matti's World:** "Go down and land", or by itself below 190 m. The dish is not needed for it. The quest that is followed after the landing is *The clicking radio*, not the map.
- **Back up:** "Climb in and fly up". Whoever has been found always comes along.
- **Back on board:** "Fly back into the ship", then the captain calls her to the long table.
- **While she carries one of Renzo's jars** nobody calls her, so the log leads to Renzo first and goes back to the other quest afterward.
- **The mail:** once the dish is turned (`dish`), those who were waiting for a letter have other lines (`MAIL` in `words.js`).
- **A meter that fills up on board:** the portal opens in front of her once she has landed (`opensLater`).

### The cabins, built on 2026-12-31

- **How it opens.** In a calm moment, 45 seconds after the cat has met Tomek (`hom_done` and `met_tomek`). The captain says over the loudspeaker that the cat may go to the cabins now, too, and Juno adds that hers is open. That is the quest *The cabins* (2 points for going in).
- **What it is.** Deck 4, between the commons and the laboratory. A passage with a red runner goes round the shaft, with five doors. Three of them stand open: Juno's (straight ahead), Matti's (to the left) and Emil's (to the right, with a chair in front of it). Every cabin has a berth with curtains under a round window that shows the same stars as in the commons.
- **Juno's mouse** (10 points, `mouse.js`). Made of felt, with a key in its back. A paw winds it up, then it runs through the passage and Juno's cabin for 24 seconds. It turns round if the cat stands in its way. She can catch it three times, and each time it is faster.
- **Four pictures from Earth** (12 points, `photos.js`). Old prints beside the doors, each from somebody else on board. They are painted when the deck opens, from the pictures of Levels 1 to 4, with the player's own cat in them, and again when she changes what she wears. Nobody explains it. Juno has three lines about it afterwards.
- **A visit to Emil** (10 points, `emil.js`). He writes letters at his desk again, one to everybody on board. She sits down beside the sheet and can take the one for Ruth up to the commons in her mouth (quest *A letter for Ruth*).
- **Also there:** the tent in Juno's cabin, the tenth place to curl up.
- **Files.** `cabins.js` (the deck and what opens it), `cabins.json` (what stands where), `mouse.js`, `photos.js`, `emil.js`. Model and light: `tools/ship/cabins.py`.

### The laboratory, built on 2026-12-31

- **How it opens.** In a calm moment, one minute after the cat has been in the cabins (`hom_done` and `cab_in`). The captain says over the loudspeaker that the laboratory is open and that the doctor would like to meet the cat, and Dr. Sen adds that it's only a checkup. That is the quest *The laboratory* (2 points for going in).
- **What it is.** Deck 3, one wide room in mint green and cream: the examination table right across from the door, a bed behind a curtain under a round window, a long workbench with bottles, seedlings under a lamp, a big old computer with tape reels, and a chair on rails.
- **Dr. Sen** (`sen.js`) stands behind the table and makes notes. She only starts to speak when the cat hops up to her, and she asks before she examines her. "Not now" is fine, she asks again next time.
- ***A complete checkup*** (24 points). One part comes after the other, and the quest says which. She can leave after any of them and go on later.
  1. The scale at the end of the table (4). It shows what she weighs with everything she wears and carries (`burden` in `beach/scale.js`). Cali 9.5 pounds, Tabby 10.2.
  2. Reflexes: a red dot on the floor, three times (2 each).
  3. The microscope with one of her own hairs (4). Afterwards there are three more slides, just to look at (`slides.js`).
  4. The chair on rails (5). On a scale nothing weighs anything while the engines rest, so a ship needs another way: the chair swings on springs, and the heavier she is, the slower it goes. Dr. Sen asks Tomek to stop the engines for it. The time of one swing in the game really follows from her weight.
  5. The certificate (5), which she keeps (`health` in `core/pockets.js`).
- **Also there:** the warm computer, the eleventh place to curl up.
- **Files.** `lab.js` (the deck and what opens it), `lab.json` (what stands where), `sen.js`, `slides.js`. Model and light: `tools/ship/lab.py`. Furniture at the outer wall has to stand close to it, or she drops into the gap behind it.

### Things to do while everything floats, and turning on the spot, built on 2027-01-01

Points on board stay the same in sum: boxes now give 28 and mugs 24, which makes room for these.

- **The cheese** (`cheese.js`, 8 points). A jar on the bar in the galley. The first push opens the clip. Under way the second one tips the jar over, away from her and along the bar: five of the twelve cubes roll out at once, and every further push shakes out up to three more. Nothing breaks. While the ship drifts the cubes come out of the open jar by themselves, whether it stands or lies, and she catches them with her mouth as she floats. Kevin eats what ends up on the floor. The jar stands there full and shut again once nobody is on the deck, and Renzo says something about it. There is no text that explains it, changed on 2027-01-02.
- **The ball** (`ball.js`, 8 points). It lies next to Juno. While the ship drifts, batting it starts a rally with her. Every hit pushes the cat back a little. One, four and eight in a row count.
- **Juno's paper stars** (`stars.js`, 20 points, icon and group in `index.js`). There are twenty-four, painted with glow paint, and she left the jar open. Under way nobody sees them. About a second into every rest eight of them float out around the cat, one after the other, on whatever deck she is, or in the shaft. Each place is found by walking through free air from where she is (`#finds`), so none is behind glass, in furniture, next to somebody's head or in a closed room. A star she has left behind goes out and comes back near her. She catches them with her mouth; a click is enough, and the star she looks at comes before the people next to it. Points after 1, 6, 12, 18 and 24. How many she has is the note `str<n>`, and only the last one is kept. They hang on a string across the round window, and with the last one the string lights up. Juno folds new ones after that. There are none while a scene, a talk, the timed run, the love story or the farewell goes on, or while she carries something for a quest (`calm`).
- **The round rug** (`landing.js`, 9 points). A braided rug with three rings between the chessboard and the sofas, snapped to the floor. In the last sixteen seconds of a rest its rings glow. Whoever is above it when the engines come back on comes down on it, and where she stands then counts: outer ring 2 points, middle ring 4, center 6, and the center from more than 1.7 m up 9. Only what is better than before counts (notes `lnd1` to `lnd4`).
- **Soap bubbles** (`bubbles.js`, 10 points). A bubble machine on the low table in front of the round window: a tin of soap water, a wire ring, a fan and a red button.
  - Under way a push gives four small ones that sink to the floor. While the ship drifts it gives seven, from walnut to melon. They hang in the air, wobble, sometimes merge, and burst on her nose, on people and on buddies
  - Every third push in a rest gives the big one, 1.4 m across. If she comes slowly, or takes the prompt, she slips in, and it carries her for eleven seconds or until she presses Space. If she comes fast it bursts
  - The first one counts 2, ten in one rest 4, the big one 4. Near the machine the button comes before any small bubble, otherwise she could never get to the third push
  - All bubbles are one instanced mesh, at most 30. The skin shows the room from the light probe of the commons, upright and upside down, so nothing is drawn a second time. It is the same on Low
- **The sheet on the line** (`sheet.js`, 8 points). It hangs on the wall of the hold, out of reach from the floor. While the ship drifts she pulls it off, it opens in the air, and when she flies into it, it lies over her with two points on her ears and her tail out at the back.
  - It counts 2, and 2 more for each of the first three people who get a start. Everybody does so once, with one short line (`SAY`), within 2.5 m and only when nobody else is talking
  - "Shake off the sheet" is always offered. In the air it keeps out of the line between the camera and her, and close to the camera it is dotted away
  - When the weight comes back it slides off and lies on the floor. It hangs on its line again once she is on another deck, and at once as soon as a scene of the story starts or the crew mourns (`free`). Then it can't be pulled off either
  - The cloth is a net of 32 by 26 points, worked out on the processor, about 1 ms per picture while it moves and nothing while it hangs still. `late()` is called from `below()` in `index.js`, so that it doesn't lag behind her
- **The pillow** (`pillow.js`, 3 points). On the laundry cart in the passage of the cabins. The third bat opens it: 220 feathers, which hang in the air while the ship drifts and come down when the engines run. It is tidied away when nobody is there.
- **Turning on the spot** (`src/entities/steps.js`). Feet used to slide round with the body. Now they stay planted and step over one after the other, and head and shoulders lead. Used by the crew (`ship/figure.js`, `turns` in `ship/crew.js`), the people of the market, Provincetown and Race Point (`entities/crowdfolk.js`), Kevin (`kevinMoves.js`), fox and ibex (`wild.js`) and the town's dogs (paws in diagonal pairs).

### The way to Matti's World, and the order outside, 2027-01-01

- `space/rush.js`: the flight there and back by itself, about five seconds. It begins with a click (`spots`, `faint`), by itself when she is flying there anyway, or with B, back to the ship, as soon as she is more than 150 m away.
- `OPEN` in `ship/goal.js`: the satellite dish and Tomek's outlets (`o_ice`), or Matti has been found already. `level.leads` in `space/index.js`: in between, each task begins when the one before it ends. `level.after`: Matti is home, and everything else may ask for her.
- `due` on an activity: not on any list and without a marker until then, unless she has found it by herself (`game.early`).
- `flight.js #edge`: she stops at 260 m from the ship and at 1,400 m from the middle of Matti's World. There is nothing in between.

## Something asleep (round 201)

`planet/sleepers.js` (with `planet/spot.js`): five animals lie rolled up between the round stones. The one nearest to her stirs every few seconds. A tap wakes it up; when all five are awake they roll around her once. After that they roll along when she runs and can be pushed like a ball. Quest `planet:asleep`, activity `asleep` (20 points), notes `slp_0` to `slp_4`. One shape drawn five times, and the shader rolls it up.

## The leaves that fly away (round 202)

`planet/leaftrees.js` (`planet/leaves.js` is the leaf material, something else): three trees, 15 m, 120 m and 220 m from the shuttle. What sits on the twigs are animals with their wings closed. If she touches a trunk they fly ahead of her to the closest tree she hasn't touched yet and come back for her when she falls behind. At the last one all three swarms circle around her, then each flies home. Quest `planet:leaves`, activity `leaves` (22 points, on the list from the start), notes `leaf_0` to `leaf_2`. The way between the trees is dry; check that again if one of them is moved.

## Small lights (round 203)

`planet/snails.js` (with `planet/spot.js`): six snails that glow live on the slope above the dark lake, at (1064, -34), between the stone steps and the balanced rock. Each has a color and a note of its own (`ALL`) and leaves a shining track. If she comes within 5 m faster than 2.4 m/s they pull in and go dark for a second or two. Whoever comes slowly, or waits beside one, can touch noses with it: it gets bright, plays its note, and isn't afraid of her anymore. With the sixth they play a short tune together, one after the other. Quest `planet:snails`, activity `snails` (24 points, on the list once it has begun), notes `snl_0` to `snl_5`, `snails` (on the list) and `snl_call`.

Once Matti is home, Noor asks about the lights over the radio: after ten calm seconds on the night side, or after 75 anywhere. Somebody who finds a snail before that begins the quest without her, and then she says nothing.

## A seed head for Hana (round 204)

Once Matti is home and Hana's ladybugs are done, she asks for a seed head of the pale flowers for the bed behind the apple tree, where nothing has grown so far. `ship/pale.js` has the quest (`ship:pale`, log entry on the planet: `planet:pale`) and the flowers, and `planet/seedform.js` the shapes that both places use.

The cat takes an open seed head in her mouth and boards the shuttle with it. It goes into her pockets then (`seedhead`, see `#packs()` in `planet/seeds.js`). In the garden she shakes it out over the soil. The flowers come up within seconds, but stay shut: they open only in the dark, when the engines rest or while the small speaker plays its morning. Then she sees them open and goes back to Hana.

While she has something to say about them, a meow is enough and the cat sits down with her (`invite` in `hana.js`). Somebody who brings a seed head without being asked can sow it all the same. One end of the bed stays free for digging (`FREE`). Notes: `pale_ask`, `pale_in`, `pale_open`, `pale_done`. Points: 5, 5 and 4.

## Something in the grass (January 2, 2027)

Justin's wish: nobody found the giant flower (`planet/picker.js`), so it got a quest that leads there, and its tree can be told from all the others now.

- **The tree** (`planet/crown.js`): red blossoms sit on the crown of the tree over the flower, and red petals rise 44 m above it. Whatever is no taller than a tree is behind the curve of this small world after about 80 m, so only the petals can be seen from the standing stones (105 m). They get larger with the distance and are not swallowed by the haze.
- **The quest** (`planet/bud.js`, and `home` in `picker.js`): a closed bud lies in the grass at (300, 6), past the animals with three legs, and now and then it moves. She carries it in her mouth to the flower, 116 m. Within 14 m the flower opens and the animal reaches out to her. With a click she hops into it, the animal takes the bud, lays it down beside itself, she hops down again, and the flower closes. When it opens, a small one stands beside the large one, and it stays there for good (`kid`).
- She can put the bud down anywhere outside of 14 m. In the shuttle and in the cave she can't keep it: then it lies where it was at first.
- Quest `planet:bud`, activity `bud` (18 points, on the list from the start). Notes: `bud_on` picked up, `bud_home` the animal has it, `bud_born` there are two. Whoever leaves between the last two gets the last points as soon as she sees both of them.

## Lost in the sun (January 2, 2027)

Justin's wish: the clear animals with six legs (`planet/glints.js`) needed a quest. `planet/stray.js`: one of them sits alone in the shade of a rock near the shuttle, at (58, -24), and the other nine wait under a tree 16 m away, at (69, -36). In between there is only sun. If her shadow falls on it while she is slow, it comes along in her shadow. Holding C is the right speed. If it is more than 1.5 m behind (`BEHIND`) it stops, and waits for her to come back. Nothing is lost by that. At the tree all ten walk in a ring, each with a note of its own, and from then on it is the tenth in the row.

The rock and the tree are looked for when the level is loaded (`#places`): a place behind a rock that the sun doesn't reach, a tree nearby, and as much sun and free ground between the two as possible. Until the quest is done the row stays under that tree. Quest `planet:stray`, activity `stray` (16 points, on the list from the start), notes `stray_on` and `stray_home`.

## The small volcanoes (round 204)

Justin's wish of January 1, 2027: small volcanoes that erupt every minute or so, and small stone animals that run up, drink the lava and laze around nearby. `planet/volcanoes.js` and `planet/lavalings.js`, in the first light, 139 m from the shuttle (`MIDDLE = at(1454, -78)`, 380 m from the snails and 63 m from the nearest way of the herd).

- Five cones, 0.42 to 0.70 m high. Each erupts every 75 seconds, one after the other, so there is something to see every 15 seconds. Smoke and rumbling begin 8.5 seconds before.
- Eleven animals. Up to four thirsty ones run to the next cone, drink, glow, waddle off, fall over and cool down. Nothing hurts them or her: on hot lava she hops back.
- Quest `planet:lava`: the little one always gets there when the basin is empty. She carries it to the next cone that smokes. After three drinks it is as big and as fast as the others. 5 + 6 + 11 points. Notes `vol_on`, `vol_1` to `vol_3`.
- How one finds it: once Matti is back on board and it has been quiet for 35 seconds on his world, Tomek asks over the radio what keeps getting hot there (`vol_call`), and when she has been there for a moment he knows (`vol_seen`). Whoever finds it alone needs no call. Until then it is called "Something hot" in the list, afterwards "The little one is too slow".

### Small corrections in the same round

- After the accident "Later that evening" comes after 45 seconds wherever she waits. If she is in somebody's way, she is moved while it is dark (`ship/farewell.js`). Before, it could take four to six minutes.
- Nobody asks for anything over the radio while the mail is coming in (`level.mail.on`).
- The way back out is called "to get the missing air bubble maker" until Tomek has asked for help (`ship/out.js`).
- The thread finds the secrets on Matti's World again (`entities/thread.js`).

### The beam comes before going outside (round 205)

Since round 202 she has the air bubble maker before she looks for Matti's things, and next to the pencil, the flask or the king the game often offered "Go outside": from 15 m on, and closer up whenever she did not aim exactly. Now that spot steps back (`yields` in `space/walk.js`) as long as something to take hold of is within 14 m, and the beam needs less exact aim the closer she is (`space/beam.js`).
