// Rule: a player who knows only English understands every line on first reading. One or two foreign words
// at most, and the meaning is in the line. Swiss German is a common Zürich form, spelled the same way each
// time; Romansh is Rumantsch Grischun. The first line of each group opens it, the rest work in any order.

const MEANS = {
  Allegra: 'hello (Romansh)', Büsi: 'kitty, cat (Swiss German)', Chrüsimüsi: 'a big mess (Swiss German)', Chum: 'come (Swiss German)', 'En Guete': 'enjoy your meal (Swiss German)',
  'Es bitzeli': 'a little bit (Swiss German)', Füchsli: 'little fox (Swiss German)', Exgüsi: 'sorry, excuse me (Swiss German)', Glöggli: 'little bell (Swiss German)', Gmüetlich: 'cosy (Swiss German)', Grüezi: 'hello, good day (Swiss German)',
  Hopp: 'quick, off you go (Swiss German)', Lueg: 'look (Swiss German)', Mungg: 'marmot (Swiss German)', Nidel: 'cream (Swiss German)', 'Piano, piano': 'slowly, gently (Swiss Italian)', Trychel: 'a big cowbell of hammered metal (Swiss German)',
  'Uf Widerluege': 'goodbye, until we see each other again (Swiss German)', 'bun di': 'good morning (Romansh)', giat: 'cat (Romansh)', gäll: 'right? (Swiss German)', Gäll: 'right? (Swiss German)', 'Ça joue': 'all is well (Swiss French)',
};
/** One line, and the words in it that need explaining. */
const L = (t, ...words) => ({ t, gloss: Object.fromEntries(words.map((w) => [w, MEANS[w]])) });

/** What Urs says. `gloss` explains the foreign words. */
export const LINES = {
  // The cat walks in
  startled: [
    L('Eleven years, and nobody knocks. Then a cat. Who also does not knock.'),
    L('A Büsi. A cat, up here. I must sit down. I am already sitting.', 'Büsi'),
    L('Exgüsi, sorry, I have forgotten how one talks to a visitor.', 'Exgüsi'),
    L('Allegra! Grüezi! Hello! One of these must be correct for a cat.', 'Allegra', 'Grüezi'),
    L('This hut is at two thousand metres. Did nobody tell you?'),
  ],
  // He watches it, as if it were a lost hiker
  curious: [
    L('You have perhaps missed a sign. The village is that way. Down.'),
    // Always the second thing he says, because from then on the speech box uses his name
    L('Up here nobody is formal. I am Urs. It means bear. Do not worry.'),
    L('No boots, no map, no rope. You are from Zürich, gäll?', 'gäll'),
    L('If you came for the Wi-Fi, I must disappoint you.'),
    L('I am not staring. I only look. Lueg, now I look away.', 'Lueg'),
    L('That is a good tail. I say this only as an observation.'),
    L('You may look around. It is one room. It goes quickly.'),
    L('For a hiker I would have soup and directions. What do cats want?'),
  ],
  // He puts down a saucer
  milk: [
    L('I was going to put this milk on the floor anyway. I often do.'),
    L('A little Nidel on the top, too. Cream. We tell nobody.', 'Nidel'),
    L('En Guete! Enjoy your meal. The kitchen closes when I say.', 'En Guete'),
    L('This milk is from Flurina. She is a cow, but very sensible.'),
    L('Es bitzeli milk. Just a little. More is also possible.', 'Es bitzeli'),
  ],
  // Coaxing it over to the stove and his knees
  offer: [
    L('Chum, Büsi. Come here. It is warm by the stove.', 'Chum', 'Büsi'),
    L('These knees are free. They have been free for a long time.'),
    L('Piano, piano. Slowly. We have all winter.', 'Piano, piano'),
    L('I will sit very still. I have had years of practice.'),
    L('My trousers are thick. Bring the claws, if you must.'),
  ],
  // The cat is on his knees. The first line answers the old lady's "Good kitty."
  lap: [
    L('Oh. Good Büsi.', 'Büsi'),
    L('I will not move now. I have nowhere to be until spring.'),
    L('Such a small animal, and such a big motor.'),
    L('It is a long time since somebody trusted these hands.'),
    L('Gmüetlich, this. Cosy. I had forgotten the word in both languages.', 'Gmüetlich'),
    L('Now my leg is asleep too. We will not wake it.'),
    L('The Romansh word for cat is giat. You look more like a Büsi.', 'giat', 'Büsi'),
    L('I came here for silence. This is better.'),
    L('The carving can wait. It has been patient with me so far.'),
  ],
  // Time to get down
  lapEnd: [
    L('So. Now I need my legs back. Down you go.'),
    L('Hopp, down you go. We must both keep our reputations.', 'Hopp'),
    L('Enough. If you stay longer, I must charge you for the night.'),
    L('The stove wants wood, and you have stolen my knees.'),
  ],
  // A storm is coming. Called from the door
  storm: [
    L('Büsi! Come in! The weather is turning!', 'Büsi'),
    L('Chum, chum! Come! The mountain is in a bad mood.', 'Chum'),
    L('The birds have gone down the valley. Now you come inside.'),
    L('Inside, please! I do not ring this bell for fun.'),
    L('When the peak disappears, we also disappear. Inside!'),
    L('Snow is coming, and you are very low to the ground!'),
    L('Lueg! Look at that sky! Come in to the stove!', 'Lueg'),
  ],
  // The storm is outside, the two of them are not
  stormInside: [
    L('So. The storm is outside, and we are not.'),
    L('The roof has heavy stones on it. It knows this wind.'),
    L('It sounds angry, but it is only the wind with nobody to talk to.'),
    L('In a storm I usually talk to the stove. You listen better.'),
    L('Ça joue. All is well. Door shut, fire fed, cat inside.', 'Ça joue'),
  ],
  // He has carried the freezing cat in
  rescued: [
    L('Easy. I have you. You are inside now.'),
    L('That was brave, and not very clever. Stay by the stove.'),
    L('Keep the scarf. It looks better on you.'),
    L('I have carried bigger things through snow. Never so carefully.'),
  ],
  // The sun is back
  clear: [
    L('There is the sun again. Off you go, Büsi.', 'Büsi'),
    L('Lueg, look, fresh snow. Not one footprint. Somebody should fix that.', 'Lueg'),
    L('The mountain says sorry. It does this every time.'),
    L('Go and play. I must look busy in here.'),
  ],
  // The cat plays with his cowbells
  bells: [
    L('Real cows wore those. None of them had your rhythm.'),
    L('The big one, the Trychel, is for a cow. You would fall over.', 'Trychel'),
    L('My mother sang to me about a Glöggli. A little bell, like that.', 'Glöggli'),
    L('I know this tune. No, wait. I do not.'),
    L('The neighbours will complain. That was a joke. There are no neighbours.'),
  ],
  // Something has been knocked over (it can be anything, so he never names it)
  broke: [
    L('It was standing there for nine years. Perhaps that was enough.'),
    L('Chrüsimüsi! It means a big mess. It also sounds like one.', 'Chrüsimüsi'),
    L('I saw that. You looked at me first, and then you did it.'),
    L('Gravity works. Thank you for checking.'),
  ],
  // Carving, and muttering to himself
  idle: [
    L('This is stone pine. It smells like the house of my grandfather.'),
    L('The ears are difficult. I said nothing. There are no ears.'),
    L('For twenty years I made train timetables. Here, nothing can be late.'),
    L('I came up for one summer. That was eleven summers ago.'),
    L('My sister writes that I should meet people. Does a cat count?'),
    L('Every morning I tell the mountain, bun di. Good morning. No answer yet.', 'bun di'),
    L('The telephone rang once. Wrong number. We talked for an hour.'),
    L('The Mungg, the marmot, sleeps until April. I understand him.', 'Mungg'),
    L('I have read every book here twice. The cheese book, three times.'),
    L('Some nights I hear trumpets under the snow, over there. I have told nobody. Now I have told a cat.'),
    L('I put out cheese for the fox. He is a strange fox. Very flat feet.'),
    L('Too much quiet is also a noise. Nobody tells you this.'),
  ],
  // The cat comes back with a penguin card
  card: [
    L('What do you have there? “Honorary penguin.” Ah. I will sit down again.'),
    L('Penguins. In the snow. This explains the cheese.'),
  ],
  // The cat has brought back his other sock
  sock: [
    L('That is my sock. I have looked for it since October. Where was it?'),
    L('Nuts. It is full of nuts. I will ask no questions.'),
    L('Now I have two again. This changes the whole evening.'),
  ],
  // The cat has seen the tree with the candles
  tree: [
    L('That hat suits you. So you found my tree in the wood. Tell nobody.'),
    L('I light it every evening. For the fox, I always say. Gäll, for the fox.', 'Gäll'),
  ],
  // A fox pup has come in behind the cat
  pup: [
    L('Who is this behind you? A Füchsli. A little fox. Good. The room was too big for two.', 'Füchsli'),
    L('It sits like a cat, and it looks at me like a cat. I will not be the one to tell it.'),
  ],
  // The cat has signed the summit book
  summit: [
    L('You were on the Tooth? Without a rope? I signed that book once, too.'),
    L('Eleven years ago I came down from there, and saw this hut. That was that.'),
  ],
  // The portal has opened
  goodbye: [
    L('That is your train, I think. Exactly on time, too.'),
    L('Uf Widerluege. It means, until we see each other again.', 'Uf Widerluege'),
    L('Come again, Büsi. You do not need to knock.', 'Büsi'),
  ],
};
