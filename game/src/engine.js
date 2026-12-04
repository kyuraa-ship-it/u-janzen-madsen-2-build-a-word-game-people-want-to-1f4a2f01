// WORDLINK engine: pure game logic with no DOM access, so the same code
// runs in the browser and in the Node self-test.
//
// A puzzle shows LEFT ___ RIGHT. The player types the link word B where
// LEFT+B and B+RIGHT are both compound words. Solving walks the chain:
// RIGHT becomes the next LEFT. Wrong guesses cost a heart and report
// exactly which side failed; hints reveal letters of a valid link.

import { SPLITS, LEVELS, DAILY_STARTS } from './chain-data.js';

// --- seeded RNG (mulberry32): same seed, same chain, every run ---
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// --- junction graph built from the compound splits ---
export function buildGraph(splits = SPLITS) {
  const after = new Map();  // word -> set of words that can follow it
  const before = new Map(); // word -> set of words that can precede it
  const pairs = new Set();  // "A|B" for every compound A+B
  for (const [a, b] of splits) {
    pairs.add(a + '|' + b);
    if (!after.has(a)) after.set(a, new Set());
    if (!before.has(b)) before.set(b, new Set());
    after.get(a).add(b);
    before.get(b).add(a);
  }
  return { after, before, pairs };
}

export function isCompound(graph, a, b) {
  return graph.pairs.has(a + '|' + b);
}

// Every word B that links A and C (A+B and B+C both compounds).
export function validLinks(graph, a, c) {
  const out = [];
  const followers = graph.after.get(a);
  if (!followers) return out;
  for (const b of followers) {
    if (isCompound(graph, b, c)) out.push(b);
  }
  return out.sort();
}

// Judge one guess: which sides form real compounds?
export function checkGuess(graph, a, guess, c) {
  const g = String(guess || '').toUpperCase().replace(/[^A-Z]/g, '');
  const leftOk = g.length > 0 && isCompound(graph, a, g);
  const rightOk = g.length > 0 && isCompound(graph, g, c);
  return { guess: g, leftOk, rightOk, solved: leftOk && rightOk };
}

// The kernel: junctions a walk can continue from forever. Computed by
// pruning dead ends until every survivor keeps a follower among survivors.
// Endless mode walks only inside the kernel, so it can never get stuck.
export function computeKernel(graph) {
  const alive = new Set([...graph.after.keys()]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const w of [...alive]) {
      const followers = graph.after.get(w) || new Set();
      if (![...followers].some((f) => alive.has(f))) {
        alive.delete(w);
        changed = true;
      }
    }
  }
  return alive;
}

// Walk a chain of junctions: path[i] + path[i+1] is a compound, so puzzle i
// shows (path[i], path[i+2]) and its canonical answer is path[i+1].
// Seeded DFS with backtracking; never revisits a junction, never bounces
// straight back (A -> B -> A would show a silly A ___ A puzzle).
export function makePath(graph, start, links, rng, allowed = null) {
  const need = links + 2;
  const path = [start];
  const used = new Set([start]);
  function step() {
    if (path.length >= need) return true;
    const cur = path[path.length - 1];
    const options = [...(graph.after.get(cur) || [])]
      .filter((w) => !used.has(w) && w !== path[path.length - 2] && (!allowed || allowed.has(w)));
    // seeded shuffle so each level seed yields its own chain
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    // while more chain is needed, try junctions with onward moves first
    // (stable partition: shuffled variety survives inside each group)
    if (path.length < need - 1) {
      const alive = options.filter((w) => (graph.after.get(w)?.size || 0) > 0);
      const dead = options.filter((w) => (graph.after.get(w)?.size || 0) === 0);
      options.length = 0;
      options.push(...alive, ...dead);
    }
    for (const w of options) {
      path.push(w); used.add(w);
      if (step()) return true;
      path.pop(); used.delete(w);
    }
    return false;
  }
  if (!step()) throw new Error(`no chain of ${links} links from ${start}`);
  return path;
}

// --- one run of the game ---
export function createGame(graph, level, rng) {
  const initialLinks = level.endless ? 10 : level.links;
  const kernel = level.endless ? computeKernel(graph) : null;
  const path = makePath(graph, level.start, initialLinks, rng, kernel);
  return {
    level,
    path,
    rng,
    kernel,
    index: 0,               // current puzzle = path[index] ___ path[index+2]
    hearts: level.hearts,
    heartsLost: 0,
    score: 0,
    streak: 0,              // consecutive first-try solves
    bestStreak: 0,
    hintsUsed: 0,
    revealed: 0,            // letters revealed by hints on this puzzle
    triedThisPuzzle: false, // any wrong guess or timeout on this puzzle
    timeLeft: level.seconds,
    status: 'playing',      // 'playing' | 'won' | 'lost'
    history: [],            // {a, b, c, points, firstTry, missed}
    lastEvent: null,
  };
}

export function currentPuzzle(game) {
  return {
    a: game.path[game.index],
    c: game.path[game.index + 2],
    answer: game.path[game.index + 1],
  };
}

export function scoreForSolve(game) {
  const timeBonus = Math.min(60, Math.max(0, Math.round(game.timeLeft)) * 2);
  const streakBonus = 25 * Math.min(game.streak, 4);
  return 100 + timeBonus + streakBonus;
}

// Endless mode grows the chain as the player advances, walking only inside
// the kernel (junctions that always keep a follower), so the chain can
// never step into a dead end like BLANK -> ET. Recent junctions are avoided
// while a fresh kernel follower exists.
function extendPath(graph, game) {
  const last = game.path[game.path.length - 1];
  const recent = new Set(game.path.slice(-8));
  const followers = [...(graph.after.get(last) || [])].filter((w) => game.kernel.has(w));
  const fresh = followers.filter((w) => !recent.has(w));
  const pool = fresh.length > 0 ? fresh : followers;
  if (pool.length === 0) throw new Error(`endless chain stuck at ${last}`);
  game.path.push(pool[Math.floor(game.rng() * pool.length)]);
}

function advance(graph, game, entry) {
  game.history.push(entry);
  game.index += 1;
  game.revealed = 0;
  game.triedThisPuzzle = false;
  game.timeLeft = game.level.seconds;
  if (game.level.endless) {
    while (game.path.length < game.index + 6) extendPath(graph, game);
  } else if (game.index >= game.level.links) {
    game.status = game.hearts > 0 ? 'won' : 'lost';
  }
}

export function submitGuess(graph, game, rawGuess) {
  if (game.status !== 'playing') return { type: 'ignored' };
  const { a, c } = currentPuzzle(game);
  const verdict = checkGuess(graph, a, rawGuess, c);
  if (!verdict.guess) return { type: 'empty' };
  if (verdict.solved) {
    const firstTry = !game.triedThisPuzzle && game.revealed === 0;
    const points = scoreForSolve(game);
    game.score += points;
    game.streak = firstTry ? game.streak + 1 : 0;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    const event = {
      type: 'solved', a, b: verdict.guess, c, points, firstTry,
      streak: game.streak,
    };
    advance(graph, game, { a, b: verdict.guess, c, points, firstTry, missed: false });
    if (game.status === 'won') event.type = 'won';
    game.lastEvent = event;
    return event;
  }
  game.hearts -= 1;
  game.heartsLost += 1;
  game.streak = 0;
  game.triedThisPuzzle = true;
  const event = {
    type: 'wrong', a, b: verdict.guess, c,
    leftOk: verdict.leftOk, rightOk: verdict.rightOk, hearts: game.hearts,
  };
  if (game.hearts <= 0) {
    game.status = 'lost';
    event.type = 'lost';
    event.answer = currentPuzzle(game).answer;
  }
  game.lastEvent = event;
  return event;
}

// A hint reveals the next letter of the canonical link for 30 points.
export function useHint(graph, game) {
  if (game.status !== 'playing') return { type: 'ignored' };
  const { answer } = currentPuzzle(game);
  if (game.revealed >= answer.length - 1) return { type: 'no-more-hints' };
  game.revealed += 1;
  game.hintsUsed += 1;
  game.score = Math.max(0, game.score - 30);
  return { type: 'hint', revealed: game.revealed, prefix: answer.slice(0, game.revealed) };
}

// Tick the per-link timer; running out costs a heart, reveals the answer,
// and moves on (the chain keeps its shape, the miss stays in the recap).
export function tick(graph, game, dtSeconds) {
  if (game.status !== 'playing') return { type: 'ignored' };
  game.timeLeft -= dtSeconds;
  if (game.timeLeft > 0) return { type: 'tick', timeLeft: game.timeLeft };
  const { a, c, answer } = currentPuzzle(game);
  game.hearts -= 1;
  game.heartsLost += 1;
  game.streak = 0;
  const event = { type: 'timeout', a, b: answer, c, hearts: game.hearts };
  advance(graph, game, { a, b: answer, c, points: 0, firstTry: false, missed: true });
  if (game.hearts <= 0) {
    game.status = 'lost';
    event.type = 'lost';
  } else if (game.status === 'won') {
    event.type = 'won';
  }
  game.lastEvent = event;
  return event;
}

export function starsFor(game) {
  if (game.status !== 'won') return 0;
  if (game.heartsLost === 0) return 3;
  if (game.heartsLost === 1) return 2;
  return 1;
}

// Endless mode: the chain grows as you play; the run ends only when hearts
// run out. `links` is just the opening stretch generated up front.
export function endlessLevel(seed) {
  const starts = ['SUN', 'FIRE', 'BOOK', 'WATER', 'STAR', 'DAY', 'RAIN', 'WORK'];
  return {
    name: 'Endless Chain',
    start: starts[seed % starts.length],
    links: 10,
    seconds: 20,
    hearts: 3,
    seed,
    endless: true,
  };
}

// The daily chain: everyone gets the same start and walk on a given date.
export function dailyLevel(dateText) {
  const seed = seedFromString('wordlink-daily-' + dateText);
  return {
    name: 'Daily Chain',
    start: DAILY_STARTS[seed % DAILY_STARTS.length],
    links: 8,
    seconds: 25,
    hearts: 3,
    seed,
    daily: dateText,
  };
}

export { LEVELS };
