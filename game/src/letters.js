// letters.js — where SPARKSPELL's letters come from.
//
// Everything here is deterministic: a mulberry32 generator seeded per
// level deals the grid, so the same level always opens on the same
// board. makeGrid refuses a board the solver cannot play: it keeps
// dealing until findWords proves at least a dozen words are hiding in
// the grid, one of them five letters or longer. The engine holds the
// same line after every collapse, so the board never dies.

import { WORD_LIST } from "./dictionary.js";

// mulberry32 is a tiny seeded generator: same seed, same stream,
// on every machine and every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// LETTER_VALUES is the point value printed in each tile's corner.
// Common letters are cheap; the awkward ones pay for themselves.
export const LETTER_VALUES = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5,
  l: 1, m: 3, n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4,
  w: 4, x: 8, y: 4, z: 10,
};

// LETTER_BAG is the draw bag: letters appear in rough English
// frequency, vowels near two fifths, so most boards spell freely.
const LETTER_BAG =
  "eeeeeeeeeeeeaaaaaaaaaiiiiiiiiioooooooonnnnnnrrrrrrttttttllll" +
  "ssssuuuuuddddgggbbccmmppffhhvvwwyykjxqz";

// drawLetter pulls one letter from the bag with the seeded stream.
// The engine's collapse refill draws through here too, so dealt and
// refilled boards share the same vowel-rich letter distribution.
export function drawLetter(rand) {
  return LETTER_BAG[Math.floor(rand() * LETTER_BAG.length)];
}

// scoreWord sums the corner values of a word's letters. The engine
// multiplies this by length and combo; here it stays the raw sum.
export function scoreWord(word) {
  let total = 0;
  for (const ch of word) total += LETTER_VALUES[ch] || 0;
  return total;
}

// WORD_SET is the solver's membership test, built once at load.
const WORD_SET = new Set(WORD_LIST);

// PREFIXES lets the solver abandon a path the moment no dictionary
// word starts with the letters gathered so far.
const PREFIXES = new Set();
for (const word of WORD_LIST) {
  for (let i = 1; i <= word.length; i++) PREFIXES.add(word.slice(0, i));
}

// neighborsOf lists the up-to-eight cells touching a cell, diagonals
// included: SPARKSPELL paths may step in any of the eight directions.
export function neighborsOf(index, size) {
  const row = Math.floor(index / size);
  const col = index % size;
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < size && c >= 0 && c < size) out.push(r * size + c);
    }
  }
  return out;
}

// findWords walks every path on the board and collects the distinct
// dictionary words of three or more letters, stopping early once
// `limit` words are known. Words in `exclude` (the ones a player has
// already found) never count toward the limit, so a playability
// proof stays honest even late in an endless run. The generator uses
// it as a playability proof; the engine re-proves the board with it
// after every collapse; the self-test uses it to audit boards.
export function findWords(letters, size, limit = 40, exclude = null) {
  const found = new Set();
  const wordSet = WORD_SET;
  const visited = new Array(letters.length).fill(false);
  const path = [];
  function walk(index, text) {
    if (found.size >= limit) return;
    const next = text + letters[index];
    if (!PREFIXES.has(next)) return;
    visited[index] = true;
    path.push(index);
    if (next.length >= 3 && wordSet.has(next) && !(exclude && exclude.has(next))) {
      found.add(next);
    }
    if (next.length < 9) {
      for (const nb of neighborsOf(index, size)) {
        if (!visited[nb]) walk(nb, next);
        if (found.size >= limit) break;
      }
    }
    path.pop();
    visited[index] = false;
  }
  for (let i = 0; i < letters.length && found.size < limit; i++) walk(i, "");
  return [...found];
}

// findPathForWord returns one concrete path spelling `word` on the
// board, or null. The hint button flashes it; keyboard typing uses it
// to turn typed letters into a highlighted path.
export function findPathForWord(letters, size, word) {
  const target = String(word).toLowerCase();
  const visited = new Array(letters.length).fill(false);
  const path = [];
  function walk(index, depth) {
    if (letters[index] !== target[depth]) return false;
    visited[index] = true;
    path.push(index);
    if (depth === target.length - 1) return true;
    for (const nb of neighborsOf(index, size)) {
      if (!visited[nb] && walk(nb, depth + 1)) return true;
    }
    path.pop();
    visited[index] = false;
    return false;
  }
  for (let i = 0; i < letters.length; i++) {
    if (walk(i, 0)) return [...path];
  }
  return null;
}

// makeGrid deals a board for a seed and proves it playable before
// returning it: at least twelve findable words, one of them five
// letters or longer. Sparks land on roughly one tile in twelve;
// `fuseCount` tiles start with a fuse of five. Retries advance the
// seed stream, so the result is still a pure function of the seed.
export function makeGrid(seed, size = 6, sparkRate = 0.09, fuseCount = 0) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const rand = mulberry32((seed + attempt * 7919) >>> 0);
    const letters = [];
    for (let i = 0; i < size * size; i++) letters.push(drawLetter(rand));
    const words = findWords(letters, size, 40);
    const hasLong = words.some((w) => w.length >= 5);
    if (words.length < 12 || !hasLong) continue;
    const sparks = new Set();
    const fuses = new Map();
    for (let i = 0; i < letters.length; i++) {
      if (rand() < sparkRate) sparks.add(i);
    }
    let guard = 0;
    while (fuses.size < fuseCount && guard < 200) {
      guard++;
      const at = Math.floor(rand() * letters.length);
      if (!sparks.has(at) && !fuses.has(at)) fuses.set(at, 5);
    }
    return { letters, sparks, fuses, proofWords: words };
  }
  // Practically unreachable; a vowel-heavy fallback keeps the game
  // playable even if every proof somehow failed.
  const letters = "sparkspellfirewordgametileburn".split("").slice(0, size * size);
  while (letters.length < size * size) letters.push("e");
  return { letters, sparks: new Set([0]), fuses: new Map(), proofWords: [] };
}
