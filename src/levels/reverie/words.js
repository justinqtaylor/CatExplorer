// What goes through her head on the way from the market to the ship. The words are the user's own: they stay as they are, and in this order.
// `secs`: how long a thought stays when nobody hurries it on, from its first word. `rest`: a breath after these words, in seconds.
// `sees`: which places come out of the white with it: 'past' for those she has been to before the last one, 'last' for the last one, or one of them by name.
export const THOUGHTS = [
  { text: 'What would really bring me fulfillment?', secs: 8.5 },
  { text: 'Why do I keep jumping from place to place?', secs: 13.5, sees: 'past' },
  { text: 'If the prospect of a lifetime on a tropical island isn\u2019t enough, what ever will be?', secs: 14, sees: 'beach' },
  { text: 'How do these portals even exist, and how do they work?', secs: 11.5, sees: 'last' },
  { text: 'Am I doing something important here?', secs: 9 },
  { text: 'This portal feels different. It\u2019s more... intense somehow.', secs: 10.5, rest: { 'different.': 1.1, 'more...': 0.9 }, tense: 0.55 },
  { text: 'Where could I be going?', secs: 6.5, tense: 1 },
];
/** Before the first thought, and how long it takes until she is gone */
export const FIRST = 4.2, PULL = 9;
