// cards.js — the deck of Tidebound Lanterns: four suits, values 1-9, and the names
// every card carries. Pure data plus deck building; no game state lives here.

export const SUITS = {
  ember: { id: 'ember', name: 'Ember', glyph: '▲', verb: 'burns', beats: 'leaf', hue: '#ff6b4a', deep: '#7a2413' },
  leaf: { id: 'leaf', name: 'Leaf', glyph: '✿', verb: 'drinks', beats: 'tide', hue: '#57d977', deep: '#14532d' },
  tide: { id: 'tide', name: 'Tide', glyph: '≋', verb: 'douses', beats: 'ember', hue: '#4db8ff', deep: '#123a5c' },
  star: { id: 'star', name: 'Star', glyph: '★', verb: 'trumps', beats: null, hue: '#ffd34d', deep: '#6b4e00' },
};

export const SUIT_ORDER = ['ember', 'leaf', 'tide', 'star'];

// Every rank has a title, so a card reads as a character, not just a number.
export const RANK_TITLES = {
  1: 'Undertow', 2: 'Drifter', 3: 'Kindler', 4: 'Ferryman', 5: 'Bellkeeper',
  6: 'Stormreader', 7: 'Lanternbearer', 8: 'Tidecaller', 9: 'Crown',
};

export function makeCard(suit, value) {
  return {
    id: `${suit}-${value}`,
    suit,
    value,
    title: RANK_TITLES[value],
    label: `${value} of ${SUITS[suit].name}`,
  };
}

export function buildDeck() {
  const deck = [];
  for (const suit of SUIT_ORDER) {
    for (let value = 1; value <= 9; value++) deck.push(makeCard(suit, value));
  }
  return deck;
}

// A tiny seeded RNG so ?seed= deals the same game every time (screenshots, replays).
export function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function shuffle(deck, rng) {
  const cards = [...deck];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function cardById(id) {
  const [suit, value] = id.split('-');
  return makeCard(suit, Number(value));
}
