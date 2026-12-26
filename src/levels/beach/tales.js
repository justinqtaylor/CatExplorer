// What Mr. Lightbourne says. He tells one short piece of the island's history a visit, two or three lines, and the next one next time.
// Rule: everything about the island is true, and checked; where the sources disagree he says "they say". What he says about himself is made up.
// He is ninety, so he was born in 1936, was five when the film was made, and raked salt himself until the end of it in 1975. Plain words, no names of anybody living.

export const LINES = {
  // From across the road, before the cat has sat down
  call: ['Good day, cat. There is room, if you like.', 'There you are.', 'Back again. Good.', 'I kept your crate free.', 'Good day, cat.'],
  first: ['That crate has held worse than a cat. Sit.', 'Lightbourne is the name. There are about fifteen family names on Salt Cay, and we are all some kind of cousin. I was born here ninety years ago, and I have sat by this road for a good part of it.'],
  // Too soon for the next piece
  soon: ['That was it for now. Come back later, and I will have thought of something else.', 'Nothing new since you left. Sit anyway.', 'Go and see some of it. It will still be here, and so will I.'],
  all: 'That is everything I know, cat. It took me ninety years, and you have it already.',
  again: ['You have heard them all, so I start over. I tell it better the second time.', 'You know this one. Pretend.', 'Stop me if I have told you this.'],
  // The sea glass she has brought up the beach, and what he does with it. See mosaic.js
  glass: { first: 'Somebody keeps leaving sea glass on that flat stone by the beach. I have an old window frame, so I have started putting it in.', more: ['More glass. I have put it in the window. It is beginning to look like somebody.', 'You have been down on the beach again. The window is coming on.', 'Good glass, that last lot. It is in the window.'], done: 'The window is finished. It is a donkey. I worked beside them for years, so I ought to know the ears.' },
};

/** In the order he tells them. The names are the ones in core/pockets.js. */
export const TALES = {
  a_salt: ['Those ponds across the road were for salt. We let the sea in through a gate, the sun took the water away, and the salt stayed.', 'It took seventy to ninety days, if the rain held off. That is all for today. I tell it in small pieces, so there is always some left.'],
  a_rake: ['I raked salt myself until I was nearly forty. Barefoot in the brine, up to the knees, from sunrise to sunset.', 'Some of us wore whompers. That is a sandal cut out of an old tire and tied on with rope. Very smart.'],
  a_cart: ['The donkeys pulled the salt carts. When the salt stopped they were let go, and they have done as they liked ever since.', 'I was let go the same year. I got a chair.'],
  a_bags: ['There is no deep harbor here, so the salt went out to the ships in small sailing boats. Forty pounds a bag, and a man carried five.', 'I carried four, and talked about the fifth.'],
  a_fish: ['You like fish, I suppose. A lot of our salt went north, to New England and Nova Scotia, and they packed cod in it.', 'So people up there had a little of this island for supper, and never knew.'],
  a_name: ['These are the Turks Islands. Most people say they are named after a cactus, small and round, with a red cap on it like a Turk in an old picture.', 'Others say Turk was once a word for a pirate. I have only met the cactus. Mind where you sit.'],
  a_sail: ['The salt rakers came down from Bermuda in 1673. Five days under sail, if the weather was good, and then the work began.', 'The island was empty by then. The Lucayans had lived here long before, and they gathered salt too. The Spanish carried them off to work in their mines.'],
  a_free: ['For seventy years or more, the people who raked this salt were owned by other people. They were not paid, and they could not leave.', 'The law said they were free on the first of August, 1834. Then it kept them with the same masters for four more years. My family counts from 1838.'],
  a_big: ['The big white house down the road took about ten years to build. The roof is stone too, and it came from Bermuda.', 'The family lived upstairs and the salt lived downstairs. On a hot day I would have taken the salt\u2019s room.'],
  a_sun: ['The house behind me was called Sunnyside once. Then two ladies of the salt family traded. One got this house, the other got the big white one.', 'I never had anything to trade for a house. I did have a good donkey.'],
  a_guns: ['There is a cannon up on Little Bluff. They say men from Bermuda kept watch there, to keep the French away from the salt.', 'The French took these islands four times all the same. They never kept them. I expect it was the heat.'],
  a_fair: ['In 1893 there was a World\u2019s Fair in Chicago, with all the wonders of the age. The salt family bought something there.', 'They came home with windmills.'],
  a_flag: ['Our flag used to have two heaps of salt on it. Somebody in London took them for huts, or igloos, and drew in a door.', 'That door stayed on the flag until the 1960s. We are polite people here.'],
  a_wind: ['In 1866 a hurricane came over. It broke nearly every house here, and in all the islands it washed more than a million bushels of salt away.', 'Most of a year to make it, one storm to lose it. Then they picked up the rakes again.'],
  a_whale: ['From January to April the humpbacks swim past, close to the shore. There was a lookout on Taylor Hill once, and boats went out after them.', 'Now the boats only go out to look. The whales seem to prefer it.'],
  a_film: ['When I was five, Hollywood came. They made a film here with Sterling Hayden and Madeleine Carroll, and called it Bahama Passage.', 'Nearly a whole film on Salt Cay, and they named it after somewhere else. I was not consulted.'],
  a_end: ['The other islands gave up salt in 1964. Here it went on until 1975, because there was no other work.', 'There were seven hundred people here once. Now it is fewer than a hundred, and the donkeys have the road.', 'Visitors ask me if it is too quiet. I tell them to sit down for a while. You did.'],
};
