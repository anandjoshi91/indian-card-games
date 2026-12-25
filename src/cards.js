// A card is a number, suit * 13 + rank: suits 0 spades, 1 hearts, 2 diamonds, 3 clubs; rank 0 is the ace, 12 the king.
export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'], RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const suitOf = c => Math.floor(c / 13), rankOf = c => c % 13;
export const height = c => (c % 13 === 0 ? 13 : c % 13); // in a trick the ace is the highest: 2 is 1, the king 12, the ace 13
export const label = c => RANKS[c % 13] + 'shdc'[suitOf(c)];
export const parseCard = t => { const s = 'shdc'.indexOf(t.slice(-1).toLowerCase()), r = RANKS.indexOf(t.slice(0, -1).toUpperCase().replace(/^T$/, '10')); if (s < 0 || r < 0) throw new Error(`Not a card: ${t}`); return s * 13 + r; };

// Numbers from 0 to 1 that only depend on the seed (mulberry32), so the same number always deals the same cards
export function randomFrom(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(list, random) { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; }
// For a hand in front of you: spades, hearts, clubs, diamonds, so that red and black take turns; high cards first
export const sortHand = hand => hand.sort((a, b) => [0, 1, 3, 2][suitOf(a)] - [0, 1, 3, 2][suitOf(b)] || height(b) - height(a));
