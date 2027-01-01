// What the people say who have quests to give and no stall of their own in lines.js, and a few words for the list. A line is text, or [text, { foreign word: meaning }]. The keys are the same as in lines.js.

/** Where the next thing for the favors lies */
export const FETCH = {
  bell: 'Fetch the clay bell from beside Toma\u2019s wheel', string: 'Fetch the red string from beside the fire', heart: 'Fetch the gingerbread heart from Smaranda\u2019s counter', mitten: 'Fetch the mitten from the end of Baba Reghina\u2019s counter',
  tuft: 'Fetch the tuft of wool from Bade Ion\u2019s counter', brush: 'Fetch the brush from Matei\u2019s counter', ball: 'Fetch the last ball from the end of Ilinca\u2019s counter',
};

/** The sellers of the other huts. x: how far to the left of their hut she sits down, looking at them */
export const GIVERS = {
  candles: { name: 'Viorica', unknown: 'The woman with the candles', whom: 'the woman with the candles', says: 'I am Viorica', voice: 184, glad: 0.4, x: 0.5, come: 'Sit with the woman at the candles', sit: 'Sit with Viorica',
    call: ['Bun\u0103 seara. Mind your whiskers, because it all burns here.', { 'Bună seara': 'good evening' }],
    first: ['I am Viorica. These are all beeswax, and they still smell of honey.'], how: [], done: ['So it was a dog! And look at him now, he has forgotten all about it.', 'Thank you for going to look. I have lit a candle for the two of you, the big one at the front.'], back: ['There you are. It is always warm here, that is the good thing about candles.', 'When one goes out, I light another, and that is how I spend my evening.'] },
};
