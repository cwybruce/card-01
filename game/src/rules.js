// rules.js — how a trick is won in Tidebound Lanterns, and how the Warden thinks.
// Resolution order, first match wins:
//   1. Undertow: a 1 topples a 9, whatever the suits.
//   2. Star trumps any non-Star.
//   3. Equal values clash: both hearts take 2 and nobody lights a lantern.
//   4. The suit cycle: Ember burns Leaf, Leaf drinks Tide, Tide douses Ember.
//   5. Otherwise the higher value takes the trick.

import { SUITS } from './cards.js';

export const START_LIFE = 24;
export const HAND_SIZE = 6;

export function resolveTrick(a, b) {
  // Returns { winner: 'a' | 'b' | 'clash', reason, damage } for cards a vs b.
  if ((a.value === 1 && b.value === 9) || (b.value === 1 && a.value === 9)) {
    const winner = a.value === 1 ? 'a' : 'b';
    const one = winner === 'a' ? a : b;
    return { winner, damage: 4, reason: `Undertow! The ${one.label} topples the Crown` };
  }
  if (a.suit === 'star' && b.suit !== 'star') {
    return { winner: 'a', damage: trumpDamage(a), reason: `★ Star trumps — ${a.label} outshines ${b.label}` };
  }
  if (b.suit === 'star' && a.suit !== 'star') {
    return { winner: 'b', damage: trumpDamage(b), reason: `★ Star trumps — ${b.label} outshines ${a.label}` };
  }
  if (a.value === b.value) {
    return { winner: 'clash', damage: 2, reason: `Clash! Two ${a.value}s meet — both hearts take 2` };
  }
  if (SUITS[a.suit].beats === b.suit) {
    return { winner: 'a', damage: cycleDamage(a), reason: `${SUITS[a.suit].glyph} ${SUITS[a.suit].name} ${SUITS[a.suit].verb} ${SUITS[b.suit].name}` };
  }
  if (SUITS[b.suit].beats === a.suit) {
    return { winner: 'b', damage: cycleDamage(b), reason: `${SUITS[b.suit].glyph} ${SUITS[b.suit].name} ${SUITS[b.suit].verb} ${SUITS[a.suit].name}` };
  }
  const winner = a.value > b.value ? 'a' : 'b';
  const high = winner === 'a' ? a : b;
  const low = winner === 'a' ? b : a;
  return {
    winner,
    damage: 2 + Math.floor(Math.abs(a.value - b.value) / 3),
    reason: `${high.label} stands taller than ${low.label}`,
  };
}

function trumpDamage(star) {
  return star.value >= 7 ? 4 : 3;
}

function cycleDamage(card) {
  return card.value >= 7 ? 4 : 3;
}

// What a card is worth keeping: Stars and Crowns are treasure, 1s are daggers
// aimed at Crowns, mid cards are kindling.
export function keepValue(card) {
  let worth = card.value;
  if (card.suit === 'star') worth += 7;
  if (card.value === 9) worth += 3;
  if (card.value === 1) worth += 5;
  return worth;
}

// The Warden follows a lead: take the trick with the cheapest card that wins,
// otherwise shed the least valuable card and keep the treasure buried.
export function wardenFollow(hand, leadCard) {
  const winning = hand
    .filter((card) => resolveTrick(leadCard, card).winner === 'b')
    .sort((x, y) => keepValue(x) - keepValue(y));
  if (winning.length > 0) return winning[0];
  return [...hand].sort((x, y) => keepValue(x) - keepValue(y))[0];
}

// The Warden leads: probe with a card the player cannot cheaply answer. It scores
// every lead against the player's open hand — how many answers beat it, and what
// those answers cost — then leads the card with the best trade.
export function wardenLead(hand, playerHand, rng) {
  let best = null;
  let bestScore = -Infinity;
  for (const card of hand) {
    const answers = playerHand.filter((p) => resolveTrick(card, p).winner === 'b');
    const cheapestAnswer = answers.length
      ? Math.min(...answers.map(keepValue))
      : 99;
    const expectedDamage = answers.length === 0
      ? 3.5
      : Math.min(...answers.map((p) => resolveTrick(card, p).damage));
    const score =
      expectedDamage * 2 +
      (answers.length === 0 ? 6 : cheapestAnswer * 0.55 - answers.length * 0.8) -
      keepValue(card) * 0.32 +
      rng() * 1.6;
    if (score > bestScore) {
      bestScore = score;
      best = card;
    }
  }
  return best;
}

// A one-line preview for the player's hover: what happens if they play this card now.
export function previewPlay(playerCard, leadCard) {
  if (!leadCard) return `${playerCard.label} — you lead. The Warden must answer it.`;
  const result = resolveTrick(leadCard, playerCard);
  if (result.winner === 'b') return `✓ Wins the trick · deals ${result.damage} — ${result.reason}`;
  if (result.winner === 'clash') return `✕ Clash · both take ${result.damage} — ${result.reason}`;
  return `✕ Loses · you take ${result.damage} — ${result.reason}`;
}
