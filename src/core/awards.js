// The achievements. Each is given once and kept for good, like the things in pockets.js.
// `keep`: it comes with that find. `secret`: what the list says while it has not been earned, where the name alone would give something away.

export const AWARDS = {
  tower: { name: 'The round tower', about: 'Find out what is at the top', keep: 'collar' },
  shelves: { name: 'Clean shelves', about: 'Knock down everything on the shelves in the cottage' },
  sheep: { name: 'Sheep rider', about: 'Stay on a sheep until it has had enough' },
  chicks: { name: 'Covered in chicks', about: 'All of them on you at the same time' },
  cave: { name: 'The penguin cave', about: 'Find the way in', secret: 'Something in the snow only shows from one side' },
  secrets4: { name: 'Four secrets', about: 'Find 4 of the 7 small secrets on the mountain' },
  secrets7: { name: 'All seven secrets', about: 'Find every small secret on the mountain' },
  snowball: { name: 'A very big snowball', about: 'Smash one of 190 cm or more' },
  lake: { name: 'Across the lake', about: 'By sledge, from the slope to the far shore' },
  gates: { name: 'The whole penguin run', about: 'Through every gate in one slide' },
  tooth: { name: 'The Tooth', about: 'Reach the book at the summit', keep: 'pin' },
  story: { name: 'The man in the hut', about: 'Hear his story to the end', keep: 'wood' },
  fox: { name: 'A wooden fox', about: 'Go on visiting him when there is nothing more to hear', keep: 'fox', secret: 'He has not put his knife away' },
  ponds: { name: 'Dry paws', about: 'Cross the salt ponds on the walls, from the road to the far side' },
  glass: { name: 'Six colors', about: 'Find sea glass of every color in one visit' },
  window: { name: 'The glass window', about: 'Bring enough sea glass to finish the picture' },
  tales: { name: 'The old man by the road', about: 'Hear everything he has to tell' },
  wall: { name: 'A seat on the sea wall', about: 'Sit with the two of them until a big wave comes' },
  flamingos: { name: 'One of the flock', about: 'Sit still among the flamingos until they feed all around you' },
  errands: { name: 'Nothing left to wonder about', about: 'Look into everything Mr. Lightbourne would like to know' },
  places: { name: 'The whole island', about: 'Visit every place that is on the map' },
  anole: { name: 'Lunch for a stranger', about: 'Win over a silver key anole', keep: 'anole', secret: 'Somebody on Little Bluff keeps watch on a stone' },
  hermits: { name: 'Ten hermit crabs', about: 'Bat all ten before the time is up' },
  horns: { name: 'Five conch horns', about: 'Turn every one of them into the wind' },
  stumps: { name: 'Clean bowled', about: 'Hit the stumps from the farthest line' },
  dominoes: { name: 'Twenty-eight', about: 'Make every domino fall in one go' },
  pearl: { name: 'One in ten thousand', about: 'Find a pearl', keep: 'pearl', secret: 'One of the empty shells rattles' },
};
export const AWARD_COUNT = Object.keys(AWARDS).length;
