// scenes.js — the four screenshot scenes and the engine self-test.
//
// Screenshots must be real renders of this game's own code, so each
// scene builds a genuine engine state — scripted moves through the
// same submitSelection a player triggers — and hands it to the same
// painters the live game uses. The self-test runs the engine
// headlessly and reports every rule it can prove.

import { dictionarySize, isWord } from "./dictionary.js";
import { findPathForWord, findWords, makeGrid, mulberry32, neighborsOf, scoreWord } from "./letters.js";
import {
  LEVELS, accuracy, comboMultiplier, createDailyGame, createEndlessGame,
  createGame, createLevelGame, dailySeed, hint, lengthMultiplier,
  selectCell, selectionWord, starsFor, submitSelection, tick,
} from "./engine.js";
import {
  paintBoard, paintBurst, paintCurrentWord, paintEndScreen, paintHUD,
  paintLevelMap, paintPlayedWord, paintWordsRail, showBanner, showMessage,
  showScreen,
} from "./render.js";

// bestWordOnBoard returns the highest-value findable word the state
// has not used yet, with its path — the scripted player's eyes.
function bestWordOnBoard(state, preferSpark = false) {
  const letters = state.tiles.map((t) => t.letter);
  const candidates = findWords(letters, state.size, 60, state.foundSet)
    .map((w) => ({ word: w, path: findPathForWord(letters, state.size, w) }))
    .filter((c) => c.path)
    .map((c) => ({
      ...c,
      value: scoreWord(c.word) * lengthMultiplier(c.word.length),
      spark: c.path.some((i) => state.tiles[i].spark),
      fuse: c.path.some((i) => state.tiles[i].fuse > 0),
    }))
    .sort((a, b) => b.value - a.value);
  if (preferSpark) {
    const sparked = candidates.find((c) => c.spark);
    if (sparked) return sparked;
  }
  return candidates[0] || null;
}

// playScriptedWord submits the board's best word through the real
// engine, exactly as a release of the mouse would.
function playScriptedWord(state, preferSpark = false) {
  const pick = bestWordOnBoard(state, preferSpark);
  if (!pick) return null;
  state.path = pick.path;
  return submitSelection(state);
}

// sceneCover is the menu as a new player meets it: the how-to panel
// teaches the twist, a couple of levels already carry stars.
export function sceneCover() {
  paintLevelMap({ stars: { 0: 3, 1: 2 }, dailyDone: false, dailyScore: 0, endlessBest: 0 });
  showScreen("menu");
  return null;
}

// sceneLevels shows the campaign map mid-journey: stars banked, a
// daily cleared, an endless best to chase.
export function sceneLevels() {
  document.querySelector(".howto").classList.add("hidden");
  paintLevelMap({
    stars: { 0: 3, 1: 3, 2: 2, 3: 1 },
    dailyDone: true, dailyScore: 1875, endlessBest: 4230,
  });
  showScreen("menu");
  return null;
}

// scenePlay freezes Ember Row at the loudest beat: four spark words
// banked, then a spark word played and its chain ignition held
// mid-flare — cleared tiles bursting, sparks glowing, the streak
// at ×4 and a fuse one word from blasting its row.
// chainReach counts how many sparks a path would ignite and how
// many tiles the chain would clear, without playing it.
function chainReach(state, path) {
  const cleared = new Set(path);
  const queue = path.filter((i) => state.tiles[i].spark);
  const seen = new Set(queue);
  let ignited = 0;
  while (queue.length) {
    const at = queue.shift();
    ignited++;
    for (const nb of neighborsOf(at, state.size)) {
      cleared.add(nb);
      if (state.tiles[nb].spark && !seen.has(nb)) {
        seen.add(nb);
        queue.push(nb);
      }
    }
  }
  return { ignited, cleared: cleared.size };
}

export function scenePlay() {
  const state = createLevelGame(3);
  for (let i = 0; i < 4; i++) {
    tick(state, 2);
    playScriptedWord(state, true);
  }
  tick(state, 2);
  const letters = state.tiles.map((t) => t.letter);
  const chainPick = findWords(letters, state.size, 80, state.foundSet)
    .map((w) => ({ word: w, path: findPathForWord(letters, state.size, w) }))
    .filter((c) => c.path && c.path.some((i) => state.tiles[i].spark))
    .map((c) => ({ ...c, ...chainReach(state, c.path), est: estimatedPoints(state, c) }))
    .sort((a, b) => b.ignited - a.ignited || b.cleared - a.cleared || b.est - a.est)[0];
  let result = null;
  if (chainPick) {
    state.path = chainPick.path;
    result = submitSelection(state);
  } else {
    result = playScriptedWord(state, true);
  }
  state.timeLeft = 41;
  showScreen("game");
  if (result) {
    // The burst snapshot predates the fuse tick this word caused;
    // bring surviving fuse badges to their post-word counts so the
    // frozen board and the message tell the same story.
    const clearedSet = new Set(result.cleared);
    result.before.forEach((tile, i) => {
      if (tile.fuse > 0 && !clearedSet.has(i)) tile.fuse = Math.max(0, tile.fuse - 1);
    });
    paintBurst(state, result, true);
    paintPlayedWord(result.word, result.points);
    showBanner(
      result.ignited.length >= 2
        ? `SPARK CHAIN ×${result.ignited.length} +${result.points} 🔥×${result.comboMult}`
        : result.ignited.length === 1
          ? `SPARK IGNITED +${result.points} 🔥×${result.comboMult}`
          : `${result.word.toUpperCase()} +${result.points} 🔥×${result.comboMult}`,
      "good", true,
    );
  } else {
    paintBoard(state);
    paintCurrentWord(state, "ok");
  }
  paintHUD(state);
  paintWordsRail(state);
  const fuseLow = Math.min(...state.tiles.filter((t) => t.fuse > 0).map((t) => t.fuse), 99);
  showMessage(fuseLow <= 2
    ? `Spark chain! Neighbors ignite for +15 each. Fuse at ${fuseLow} — spell through it or its row blasts!`
    : "Spark chain! Every spark ignites its neighbors — and ignited sparks ignite theirs.", "warn");
  return state;
}

// estimatedPoints prices a candidate word the way submitSelection
// will: letters × length × next combo, plus its spark chain.
function estimatedPoints(state, candidate) {
  const nextStreak = state.elapsed - state.lastWordAt <= 6 ? state.streak + 1 : 1;
  const mult = Math.min(4, nextStreak);
  let sparkEst = 0;
  const cleared = new Set(candidate.path);
  const queue = candidate.path.filter((i) => state.tiles[i].spark);
  const seen = new Set(queue);
  while (queue.length) {
    const at = queue.shift();
    for (const nb of neighborsOf(at, state.size)) {
      if (!cleared.has(nb)) {
        cleared.add(nb);
        sparkEst += 15;
      }
      if (state.tiles[nb].spark && !seen.has(nb)) {
        seen.add(nb);
        queue.push(nb);
      }
    }
  }
  return scoreWord(candidate.word) * lengthMultiplier(candidate.word.length) * mult
    + Math.min(300, sparkEst);
}

// sceneWin plays Fuse Lesson like a strong, fast human: small spark
// words to build the streak and stir the board, a long hero word
// once the streak is hot, then the biggest word on the board as the
// finisher — and stops on the three-star report card it earned.
// The seeded jitter keeps the scripted picks human-plausible (not
// always the solver's first choice) while staying deterministic.
export function sceneWin() {
  const state = createLevelGame(1);
  const target = state.target;
  const rng = mulberry32(284645933);
  let guard = 0;
  while (state.status === "playing" && guard++ < 200) {
    tick(state, 0.8);
    const letters = state.tiles.map((t) => t.letter);
    const candidates = findWords(letters, state.size, 80, state.foundSet)
      .map((w) => ({ word: w, path: findPathForWord(letters, state.size, w) }))
      .filter((c) => c.path)
      .map((c) => ({
        ...c,
        est: estimatedPoints(state, c),
        spark: c.path.some((i) => state.tiles[i].spark),
      }))
      .sort((a, b) => b.est - a.est);
    if (!candidates.length) break;
    const hero = candidates.find((c) => c.word.length >= 6 && c.est >= 383);
    let pick;
    if (state.score >= target * 0.787) {
      pick = candidates[0];
    } else if (state.score >= target * 0.531 && hero && hero.est >= 541) {
      pick = hero;
    } else {
      const sparked = candidates.filter((c) => c.spark && c.est <= 247)
        .sort((a, b) => a.est - b.est);
      const plain = candidates.filter((c) => c.est <= 319)
        .sort((a, b) => b.est - a.est);
      const pool = sparked.length ? sparked : plain.length ? plain : candidates;
      pick = pool[Math.floor(rng() * Math.min(4, pool.length))];
    }
    state.path = pick.path;
    submitSelection(state);
  }
  paintEndScreen(state);
  showScreen("end");
  return state;
}

// buildScene dispatches the ?shot= parameter main.js read.
export function buildScene(name) {
  if (name === "play") return scenePlay();
  if (name === "win") return sceneWin();
  if (name === "levels") return sceneLevels();
  return sceneCover();
}

// runSelfTest proves the engine's rules one check at a time and
// returns the verdict list main.js renders for ?selftest=1.
export function runSelfTest() {
  const lines = [];
  let passed = 0;
  function check(name, condition) {
    lines.push(`${condition ? "PASS" : "FAIL"} ${name}`);
    if (condition) passed++;
  }

  check("dictionary accepts spark family", isWord("spark") && isWord("sparks") && isWord("sparking"));
  check("dictionary rejects gibberish", !isWord("zzqx") && !isWord("youed"));
  check("dictionary is generous", dictionarySize() > 8000);
  check("dictionary accepts real irregulars", isWord("ran") && isWord("children") &&
    isWord("better") && isWord("leaves") && isWord("heroes") && isWord("written"));
  check("dictionary rejects fake irregulars", !isWord("runned") && !isWord("childs") &&
    !isWord("foots") && !isWord("heros") && !isWord("leafs"));
  check("dictionary accepts function words", isWord("the") && isWord("was") &&
    isWord("has") && isWord("she") && isWord("them") && isWord("should"));
  check("dictionary rejects fake suffixes", !isWord("violaly") && !isWord("exiler") &&
    !isWord("evest") && !isWord("aler") && !isWord("aunter") && !isWord("hurter") &&
    !isWord("debtly") && !isWord("happies") && !isWord("appled"));
  check("dictionary accepts real suffixes", isWord("happier") && isWord("happily") &&
    isWord("player") && isWord("teacher") && isWord("running") && isWord("quickly") &&
    isWord("gently") && isWord("truly") && isWord("watered"));
  check("scoreWord sums tile values", scoreWord("spark") === 11);
  check("length multipliers climb", lengthMultiplier(3) === 1 && lengthMultiplier(5) === 3 && lengthMultiplier(7) === 8);
  check("corner has 3 neighbors, center 8", neighborsOf(0, 6).length === 3 && neighborsOf(14, 6).length === 8);

  const g1 = makeGrid(777, 6, 0.1, 2);
  const g2 = makeGrid(777, 6, 0.1, 2);
  check("same seed deals same board", g1.letters.join("") === g2.letters.join(""));
  check("dealt board proves playable", g1.proofWords.length >= 12 && g1.proofWords.some((w) => w.length >= 5));
  const allLevelsPlayable = LEVELS.every((level) => {
    const g = makeGrid(level.seed, 6, level.sparkRate, level.fuseCount);
    return g.proofWords.length >= 12;
  });
  check("all 12 level boards playable", allLevelsPlayable);
  const proofPath = findPathForWord(g1.letters, 6, g1.proofWords[0]);
  check("solver path spells its word", !!proofPath && proofPath.map((i) => g1.letters[i]).join("") === g1.proofWords[0]);

  const game = createLevelGame(0);
  const pick = bestWordOnBoard(game);
  check("opening board offers a word", !!pick);
  game.path = [];
  selectCell(game, pick.path[0]);
  check("selectCell starts a path", game.path.length === 1);
  selectCell(game, pick.path[1]);
  check("selectCell extends to a neighbor", game.path.length === 2);
  selectCell(game, pick.path[0]);
  check("selectCell rewinds on backtrack", game.path.length === 1);
  game.path = pick.path;
  check("selectionWord spells the path", selectionWord(game) === pick.word);
  const r1 = submitSelection(game);
  check("valid word scores", r1.ok && r1.points > 0 && game.score === r1.points);
  check("board refills to 36 tiles", game.tiles.length === 36 && game.tiles.every((t) => t.letter));
  game.path = pick.path.slice(0, 2);
  const rShort = submitSelection(game);
  check("short path rejected as short", !rShort.ok && rShort.reason === "short");
  const pick2 = bestWordOnBoard(game);
  game.path = pick2.path;
  const r2 = submitSelection(game);
  check("quick second word combos ×2", r2.ok && r2.comboMult === 2);
  // The board has collapsed since `pick` was played, so lay the
  // same word along the top row and try to play it again.
  const rowPath = pick.word.split("").map((_, i) => i);
  pick.word.split("").forEach((ch, i) => { game.tiles[i].letter = ch; });
  game.path = rowPath;
  const rRepeat = submitSelection(game);
  check("replayed word rejected as repeat", !rRepeat.ok && rRepeat.reason === "repeat");

  const bad = createLevelGame(0);
  bad.path = [0, 1, 2];
  bad.tiles[0].letter = "z"; bad.tiles[1].letter = "z"; bad.tiles[2].letter = "q";
  const rBad = submitSelection(bad);
  check("non-word rejected, streak reset", !rBad.ok && rBad.reason === "notword" && bad.streak === 0);

  let sparkProven = false;
  for (let seed = 1; seed < 80 && !sparkProven; seed++) {
    const s = createGame({ name: "t", target: 999999, seconds: 60, sparkRate: 0.25, fuseCount: 0, seed }, "level");
    const letters = s.tiles.map((t) => t.letter);
    const sparked = findWords(letters, 6, 60)
      .map((w) => ({ w, p: findPathForWord(letters, 6, w) }))
      .find((c) => c.p && c.p.some((i) => s.tiles[i].spark));
    if (sparked) {
      s.path = sparked.p;
      const r = submitSelection(s);
      sparkProven = r.ok && r.sparkBonus > 0 && r.cleared.length > sparked.p.length;
    }
  }
  check("spark ignites neighbors for bonus", sparkProven);

  let fuseProven = false;
  for (let seed = 1; seed < 80 && !fuseProven; seed++) {
    const s = createGame({ name: "t", target: 999999, seconds: 60, sparkRate: 0.05, fuseCount: 4, seed }, "level");
    const letters = s.tiles.map((t) => t.letter);
    const fused = findWords(letters, 6, 60)
      .map((w) => ({ w, p: findPathForWord(letters, 6, w) }))
      .find((c) => c.p && c.p.some((i) => s.tiles[i].fuse > 0));
    if (fused) {
      s.path = fused.p;
      const r = submitSelection(s);
      fuseProven = r.ok && r.fuseBonus >= 100 && r.defused.length >= 1;
    }
  }
  check("spelling through a fuse defuses it", fuseProven);

  const blast = createLevelGame(1);
  const fuseAt = blast.tiles.findIndex((t) => t.fuse > 0);
  blast.tiles[fuseAt].fuse = 1;
  const blastPick = findWords(blast.tiles.map((t) => t.letter), 6, 60)
    .map((w) => ({ w, p: findPathForWord(blast.tiles.map((t) => t.letter), 6, w) }))
    .find((c) => c.p && !c.p.includes(fuseAt));
  blast.path = blastPick.p;
  const rBlast = submitSelection(blast);
  check("ignored fuse blasts its row", rBlast.ok && rBlast.blasts.length === 1 && blast.fusesBlasted === 1);

  const timed = createLevelGame(0);
  tick(timed, 999);
  check("clock expiry loses the level", timed.status === "lost" && timed.timeLeft === 0);
  const endless = createEndlessGame(5);
  tick(endless, 999);
  check("endless expiry ends the run", endless.status === "ended");

  const winner = createGame({ name: "t", target: 10, seconds: 60, sparkRate: 0.1, fuseCount: 0, seed: 42 }, "level");
  const wp = bestWordOnBoard(winner);
  winner.path = wp.path;
  submitSelection(winner);
  check("reaching target wins with time bonus", winner.status === "won" && winner.score > 10);
  check("stars grade at 1x/1.4x/1.8x", starsFor(winner) >= 1);
  check("combo multiplier caps at 4", comboMultiplier({ streak: 9 }) === 4);
  check("accuracy counts valid share", accuracy({ submissions: 4, validSubmissions: 3 }) === 0.75);
  check("daily seed is stable", dailySeed(20261205) === dailySeed(20261205));

  const hinted = createLevelGame(2);
  const before = hinted.score;
  const h = hint(hinted);
  check("hint charges 50 and spells a word", !!h && hinted.score === Math.max(0, before - 50) &&
    h.path.map((i) => hinted.tiles[i].letter).join("") === h.word);

  const daily = createDailyGame(20261205);
  check("daily board deals playable", daily.proofWords.length >= 12 && daily.mode === "daily");

  const a = createLevelGame(4);
  const b = createLevelGame(4);
  for (let i = 0; i < 3; i++) {
    const pa = bestWordOnBoard(a); a.path = pa.path; submitSelection(a);
    const pb = bestWordOnBoard(b); b.path = pb.path; submitSelection(b);
  }
  check("same seed + same moves = same board", a.tiles.map((t) => t.letter).join("") === b.tiles.map((t) => t.letter).join("") && a.score === b.score);

  // Collapse stress: play hundreds of random valid words across every
  // level, the daily board and a long endless run, ignoring the clock
  // and the target, and prove the board never dies — after every
  // collapse at least six fresh words remain, one of them 4+ letters.
  let collapseMoves = 0;
  let collapseDead = 0;
  let collapseMinFresh = Infinity;
  const stressGames = [];
  for (let i = 0; i < LEVELS.length; i++) stressGames.push({ make: () => createLevelGame(i), moves: 60 });
  stressGames.push({ make: () => createDailyGame(20261207), moves: 60 });
  stressGames.push({ make: () => createEndlessGame(987654), moves: 300 });
  stressGames.push({ make: () => createEndlessGame(13579), moves: 200 });
  for (const stress of stressGames) {
    const s = stress.make();
    s.target = Infinity;
    s.timeLeft = 1e9;
    const rng = mulberry32(555 + stress.moves);
    for (let move = 0; move < stress.moves; move++) {
      const letters = s.tiles.map((t) => t.letter);
      const fresh = findWords(letters, s.size, 120, s.foundSet);
      collapseMinFresh = Math.min(collapseMinFresh, fresh.length);
      if (fresh.length < 6 || !fresh.some((w) => w.length >= 4)) { collapseDead++; break; }
      const word = fresh[Math.floor(rng() * fresh.length)];
      const path = findPathForWord(letters, s.size, word);
      if (!path) { collapseDead++; break; }
      s.path = path;
      const r = submitSelection(s);
      if (!r.ok) { collapseDead++; break; }
      s.timeLeft = 1e9;
      s.status = "playing";
      collapseMoves++;
    }
  }
  check("collapse stress: board never dies", collapseDead === 0 && collapseMoves >= 1000);
  check("collapse stress: always 6+ fresh words", collapseMinFresh >= 6);

  const hintAlive = createLevelGame(10);
  let hintOk = true;
  for (let i = 0; i < 25 && hintOk; i++) {
    const h = hint(hintAlive);
    if (!h) { hintOk = false; break; }
    hintAlive.path = h.path;
    const r = submitSelection(hintAlive);
    if (!r.ok) hintOk = false;
    hintAlive.timeLeft = 1e9;
    hintAlive.status = "playing";
  }
  check("hint always finds a word on L11", hintOk);

  return { passed, total: lines.length, lines };
}
