// engine.js — SPARKSPELL's rules, with no DOM in sight.
//
// The engine owns the whole game state: the 6x6 board, the player's
// selected path, score, combo streak, the countdown, sparks and fuses.
// It never touches the page; render.js paints what the engine reports,
// and input.js translates drags and keystrokes into engine calls.
// Every random draw comes from the level's seeded stream, so a game
// is a pure function of its seed and the player's moves.

import { isWord } from "./dictionary.js";
import {
  drawLetter,
  findPathForWord,
  findWords,
  makeGrid,
  mulberry32,
  neighborsOf,
  scoreWord,
} from "./letters.js";

export const GRID_SIZE = 6;
export const COMBO_WINDOW = 6; // seconds to keep a streak alive
export const HINT_COST = 50;

// LEVELS is the twelve-level campaign. Targets climb, the clock
// tightens, and fuses arrive at level two and multiply from there.
export const LEVELS = [
  { name: "First Sparks", target: 900, seconds: 75, sparkRate: 0.09, fuseCount: 0, seed: 1101 },
  { name: "Fuse Lesson", target: 1300, seconds: 75, sparkRate: 0.09, fuseCount: 1, seed: 2202 },
  { name: "Warm Grid", target: 1550, seconds: 72, sparkRate: 0.10, fuseCount: 1, seed: 3303 },
  { name: "Ember Row", target: 1800, seconds: 72, sparkRate: 0.10, fuseCount: 2, seed: 4404 },
  { name: "Kindling", target: 2250, seconds: 70, sparkRate: 0.11, fuseCount: 2, seed: 5505 },
  { name: "Crossfire", target: 2550, seconds: 68, sparkRate: 0.11, fuseCount: 2, seed: 6606 },
  { name: "Hot Corner", target: 3150, seconds: 66, sparkRate: 0.12, fuseCount: 3, seed: 7707 },
  { name: "Powder Keg", target: 3400, seconds: 64, sparkRate: 0.12, fuseCount: 3, seed: 8808 },
  { name: "Chain Reaction", target: 4100, seconds: 62, sparkRate: 0.13, fuseCount: 3, seed: 9909 },
  { name: "Wildfire", target: 4150, seconds: 60, sparkRate: 0.13, fuseCount: 4, seed: 11110 },
  { name: "Meltdown", target: 4950, seconds: 54, sparkRate: 0.14, fuseCount: 4, seed: 12111 },
  { name: "Supernova", target: 5450, seconds: 52, sparkRate: 0.15, fuseCount: 5, seed: 13112 },
];

// lengthMultiplier pays for ambition: a seven-letter word is worth
// eight times its letters before combo even speaks.
export function lengthMultiplier(length) {
  if (length >= 8) return 10;
  if (length === 7) return 8;
  if (length === 6) return 5;
  if (length === 5) return 3;
  if (length === 4) return 2;
  return 1;
}

// timeBonusFor rewards long words with seconds back on the clock.
export function timeBonusFor(length) {
  if (length >= 7) return 4;
  if (length >= 5) return 2;
  return 0;
}

// dailySeed turns a calendar date (YYYYMMDD as a number) into the
// seed every player shares that day.
export function dailySeed(dateInt) {
  return (Math.imul(dateInt, 2654435761) >>> 0) % 100000000;
}

// createGame deals a fresh board for a level config and returns the
// state every other engine function mutates. `mode` is "level",
// "daily" or "endless"; endless has no target, only survival.
export function createGame(config, mode = "level") {
  const grid = makeGrid(config.seed, GRID_SIZE, config.sparkRate, config.fuseCount);
  const rand = mulberry32((config.seed ^ 0x9e3779b9) >>> 0);
  let nextId = 1;
  const tiles = grid.letters.map((letter, i) => ({
    id: nextId++,
    letter,
    spark: grid.sparks.has(i),
    fuse: grid.fuses.get(i) || 0,
  }));
  return {
    mode,
    config,
    size: GRID_SIZE,
    tiles,
    rand,
    nextId,
    path: [],
    score: 0,
    target: mode === "endless" ? Infinity : config.target,
    timeLeft: config.seconds,
    elapsed: 0,
    streak: 0,
    lastWordAt: -Infinity,
    wordsFound: [],
    foundSet: new Set(),
    bestWord: null,
    submissions: 0,
    validSubmissions: 0,
    sparksIgnited: 0,
    fusesDefused: 0,
    fusesBlasted: 0,
    status: "playing",
    proofWords: grid.proofWords,
  };
}

// createLevelGame starts campaign level `index` (0-based).
export function createLevelGame(index) {
  return createGame(LEVELS[index], "level");
}

// createDailyGame starts today's shared board: two fuses, generous
// sparks, a target tuned for a single sitting.
export function createDailyGame(dateInt) {
  return createGame(
    { name: "Daily Spark", target: 1750, seconds: 75, sparkRate: 0.11, fuseCount: 2, seed: dailySeed(dateInt) },
    "daily",
  );
}

// createEndlessGame starts the survival board: no target, the clock
// only refills through long words and defused fuses.
export function createEndlessGame(seed = 424242) {
  return createGame(
    { name: "Endless", target: Infinity, seconds: 60, sparkRate: 0.11, fuseCount: 2, seed },
    "endless",
  );
}

// selectionWord spells the word the current path is tracing.
export function selectionWord(state) {
  return state.path.map((i) => state.tiles[i].letter).join("");
}

// selectCell grows or rewinds the path. Stepping onto a cell already
// in the path rewinds to it (dragging backwards undoes), stepping to
// a neighbor extends, anything else is ignored. Returns true when
// the path changed.
export function selectCell(state, index) {
  if (state.status !== "playing") return false;
  const at = state.path.indexOf(index);
  if (at >= 0) {
    if (at === state.path.length - 1) return false;
    state.path = state.path.slice(0, at + 1);
    return true;
  }
  if (state.path.length === 0) {
    state.path = [index];
    return true;
  }
  const last = state.path[state.path.length - 1];
  if (neighborsOf(last, state.size).includes(index)) {
    state.path.push(index);
    return true;
  }
  return false;
}

// clearSelection drops the current path without scoring it.
export function clearSelection(state) {
  state.path = [];
}

// comboMultiplier is the streak, capped at four.
export function comboMultiplier(state) {
  return Math.min(4, Math.max(1, state.streak));
}

// freshWords lists the words still hiding on the board that the
// player has not found yet — the only words that keep a board alive.
function freshWords(state, limit = 80) {
  const letters = state.tiles.map((t) => t.letter);
  return findWords(letters, state.size, limit, state.foundSet);
}

// boardPlayable is the proof every board must pass before play
// continues: at least six fresh words, one of them four letters or
// longer, so a hint always exists and the next move always does too.
function boardPlayable(state) {
  const fresh = freshWords(state);
  return fresh.length >= 6 && fresh.some((w) => w.length >= 4);
}

// PLANT_WORDS are clean common words the last-resort repair writes
// onto the board, one per row, when random refills keep failing.
const PLANT_WORDS = `
spark spell flame ember blaze light shine glow burn flare kindle match candle
torch lantern fire heat warm bright star moon sun sky cloud rain snow wind
storm river ocean lake beach island forest garden flower leaf tree grass
stone rock gold silver copper iron steel glass wood paper book word letter
story song music dance play game fun joy happy smile laugh dream wish hope
love heart friend family home house door window table chair bread cake apple
grape lemon peach melon berry sweet sugar honey milk cheese
`.split(/\s+/).filter(Boolean);

// ensurePlayable re-proves the board after a collapse and repairs it
// until the proof passes. Repairs escalate, all from the seeded
// stream so the game stays a pure function of seed and moves:
// redraw the fresh refill tiles, reshuffle every letter, deal a
// proven board's letters, and finally plant known words row by row.
// The plant step cannot fail: six planted rows are six fresh words.
function ensurePlayable(state, refill) {
  if (boardPlayable(state)) return;
  for (let attempt = 0; attempt < 40; attempt++) {
    for (const i of refill) state.tiles[i].letter = drawLetter(state.rand);
    if (boardPlayable(state)) return;
  }
  for (let attempt = 0; attempt < 24; attempt++) {
    const letters = state.tiles.map((t) => t.letter);
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(state.rand() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    letters.forEach((letter, i) => { state.tiles[i].letter = letter; });
    if (boardPlayable(state)) return;
  }
  for (let attempt = 0; attempt < 24; attempt++) {
    const seed = Math.floor(state.rand() * 1000000000);
    const grid = makeGrid(seed, state.size, state.config.sparkRate, 0);
    grid.letters.forEach((letter, i) => { state.tiles[i].letter = letter; });
    if (boardPlayable(state)) return;
  }
  const plants = PLANT_WORDS.filter((w) => !state.foundSet.has(w) && w.length <= state.size);
  for (let row = 0; row < state.size; row++) {
    const word = plants[row % plants.length];
    for (let col = 0; col < word.length; col++) {
      state.tiles[row * state.size + col].letter = word[col];
    }
  }
}

// collapseBoard drops surviving tiles down their columns and rains
// fresh letters in from the seeded stream, drawn from the same
// vowel-rich bag that deals the opening board. Fresh tiles may
// arrive as sparks; fuses only ever arrive through maybeSpawnFuse.
// Before returning it re-proves the board playable, so a collapse
// can never strand the player on a dead board.
function collapseBoard(state, cleared) {
  const size = state.size;
  const gone = new Set(cleared);
  const next = new Array(state.tiles.length);
  const refill = [];
  for (let col = 0; col < size; col++) {
    const survivors = [];
    for (let row = size - 1; row >= 0; row--) {
      const i = row * size + col;
      if (!gone.has(i)) survivors.push(state.tiles[i]);
    }
    let writeRow = size - 1;
    for (const tile of survivors) {
      next[writeRow * size + col] = tile;
      writeRow--;
    }
    while (writeRow >= 0) {
      const at = writeRow * size + col;
      next[at] = {
        id: state.nextId++,
        letter: drawLetter(state.rand),
        spark: state.rand() < state.config.sparkRate,
        fuse: 0,
      };
      refill.push(at);
      writeRow--;
    }
  }
  state.tiles = next;
  ensurePlayable(state, refill);
}

// maybeSpawnFuse keeps fuse pressure steady: every fifth valid word,
// if the board holds fewer fuses than the level wants, a fresh fuse
// of five lands on a random plain tile.
function maybeSpawnFuse(state) {
  if (!state.config.fuseCount) return;
  if (state.validSubmissions % 5 !== 0) return;
  const live = state.tiles.filter((t) => t.fuse > 0).length;
  if (live >= state.config.fuseCount) return;
  const plain = state.tiles
    .map((t, i) => i)
    .filter((i) => !state.tiles[i].spark && state.tiles[i].fuse === 0);
  if (!plain.length) return;
  const at = plain[Math.floor(state.rand() * plain.length)];
  state.tiles[at].fuse = 5;
}

// submitSelection judges the traced path. On a valid word it scores,
// ignites sparks, ticks fuses, collapses the board and checks the
// win; on anything else it explains itself and resets the streak
// where the rules say so. The result carries a snapshot of the
// board before collapse so render.js can animate the burst.
export function submitSelection(state) {
  const word = selectionWord(state);
  const result = {
    ok: false, word, points: 0, reason: "", message: "",
    base: 0, lenMult: 1, comboMult: 1, sparkBonus: 0, fuseBonus: 0,
    timeBonus: 0, cleared: [], ignited: [], defused: [], blasts: [],
    before: state.tiles.map((t) => ({ ...t })),
    path: [...state.path],
  };
  if (state.status !== "playing") {
    result.reason = "over";
    return result;
  }
  state.submissions++;
  if (word.length < 3) {
    result.reason = "short";
    result.message = "Words need at least 3 letters.";
    return result;
  }
  if (state.foundSet.has(word)) {
    result.reason = "repeat";
    result.message = `"${word.toUpperCase()}" is already found.`;
    clearSelection(state);
    return result;
  }
  if (!isWord(word)) {
    result.reason = "notword";
    result.message = `"${word.toUpperCase()}" is not in the dictionary.`;
    state.streak = 0;
    clearSelection(state);
    return result;
  }

  // A real word. Streak first: a word inside the combo window
  // raises the multiplier this very word is paid at.
  state.streak = state.elapsed - state.lastWordAt <= COMBO_WINDOW ? state.streak + 1 : 1;
  state.lastWordAt = state.elapsed;
  result.comboMult = comboMultiplier(state);
  result.base = scoreWord(word);
  result.lenMult = lengthMultiplier(word.length);
  result.timeBonus = timeBonusFor(word.length);
  let points = result.base * result.lenMult * result.comboMult;

  const cleared = new Set(state.path);
  // Sparks: every spark in the path ignites its eight neighbors for
  // 15 points each, and ignited sparks ignite theirs in turn.
  const sparkQueue = state.path.filter((i) => state.tiles[i].spark);
  const ignitedSparks = new Set(sparkQueue);
  while (sparkQueue.length) {
    const at = sparkQueue.shift();
    result.ignited.push(at);
    state.sparksIgnited++;
    for (const nb of neighborsOf(at, state.size)) {
      if (!cleared.has(nb)) {
        cleared.add(nb);
        result.sparkBonus += 15;
      }
      if (state.tiles[nb].spark && !ignitedSparks.has(nb)) {
        ignitedSparks.add(nb);
        sparkQueue.push(nb);
      }
    }
  }
  result.sparkBonus = Math.min(300, result.sparkBonus); // chains thrill, capped pay
  points += result.sparkBonus;

  // Fuses in the path are defused for 100 points and two seconds.
  for (const i of state.path) {
    if (state.tiles[i].fuse > 0) {
      result.defused.push(i);
      result.fuseBonus += 100;
      result.timeBonus += 2;
      state.fusesDefused++;
    }
  }
  points += result.fuseBonus;

  // Every other fuse ticks down; one reaching zero blasts its row
  // clear for no points and three seconds off the clock.
  for (let i = 0; i < state.tiles.length; i++) {
    if (cleared.has(i) || state.tiles[i].fuse <= 0) continue;
    state.tiles[i].fuse--;
    if (state.tiles[i].fuse === 0) {
      const row = Math.floor(i / state.size);
      result.blasts.push(row);
      state.fusesBlasted++;
      result.timeBonus -= 3;
      for (let c = 0; c < state.size; c++) cleared.add(row * state.size + c);
    }
  }

  result.cleared = [...cleared];
  result.points = points;
  result.ok = true;
  result.message = `${word.toUpperCase()} +${points}`;
  state.score += points;
  state.timeLeft = Math.min(99, state.timeLeft + result.timeBonus);
  state.validSubmissions++;
  state.foundSet.add(word);
  state.wordsFound.push({ word, points });
  if (!state.bestWord || points > state.bestWord.points) {
    state.bestWord = { word, points };
  }
  clearSelection(state);
  collapseBoard(state, result.cleared);
  maybeSpawnFuse(state);

  if (state.score >= state.target) {
    state.status = "won";
    state.score += Math.floor(state.timeLeft) * 5; // time bonus
  }
  return result;
}

// tick advances the clock. The streak display decays when the combo
// window lapses; the game ends when time runs out short of target
// (endless simply ends, its score is the result).
export function tick(state, dt) {
  if (state.status !== "playing") return;
  state.elapsed += dt;
  state.timeLeft -= dt;
  if (state.elapsed - state.lastWordAt > COMBO_WINDOW) state.streak = 0;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.status = state.mode === "endless" ? "ended" : "lost";
  }
}

// hint finds the longest word still hiding on the board that the
// player has not found, charges HINT_COST, and returns its path for
// render.js to flash. The collapse proof guarantees a fresh word
// always exists, so null means the game is already over.
export function hint(state) {
  if (state.status !== "playing") return null;
  const letters = state.tiles.map((t) => t.letter);
  const candidates = freshWords(state, 60)
    .sort((a, b) => b.length - a.length || scoreWord(b) - scoreWord(a));
  if (!candidates.length) return null;
  const path = findPathForWord(letters, state.size, candidates[0]);
  if (!path) return null;
  state.score = Math.max(0, state.score - HINT_COST);
  return { word: candidates[0], path };
}

// starsFor grades a finished level: one star at target, two at
// 1.25x, three at 1.55x. The time bonus counts, so fast wins shine.
export function starsFor(state) {
  if (state.mode === "endless") return 0;
  if (state.score >= state.target * 1.55) return 3;
  if (state.score >= state.target * 1.25) return 2;
  if (state.score >= state.target) return 1;
  return 0;
}

// accuracy is the share of submissions that were real, new words.
export function accuracy(state) {
  if (!state.submissions) return 1;
  return state.validSubmissions / state.submissions;
}
