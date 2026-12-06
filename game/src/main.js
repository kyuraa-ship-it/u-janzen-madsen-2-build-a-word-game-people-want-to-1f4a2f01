// main.js — SPARKSPELL's conductor.
//
// This file boots the page, owns the screen flow (menu, game,
// report), runs the clock, and translates engine results into
// bursts, banners and sounds. Rules live in engine.js, pixels in
// render.js, hands in input.js; here they are merely introduced.

import { isWord } from "./dictionary.js";
import {
  LEVELS, createDailyGame, createEndlessGame, createLevelGame, hint,
  selectionWord, starsFor, submitSelection, tick,
} from "./engine.js";
import {
  initRender, paintBoard, paintBurst, paintCurrentWord, paintEndScreen,
  paintHUD, paintLevelMap, paintWordsRail, setPausedVeil, showBanner,
  showMessage, showScreen,
} from "./render.js";
import { attachInput } from "./input.js";
import {
  blastSound, clickSound, invalidSound, loseSound, setMuted, sparkSound,
  tickSound, winSound, wordSound,
} from "./sound.js";
import { buildScene, runSelfTest } from "./scenes.js";

const STORAGE_KEY = "sparkspell-progress-v1";
let game = null;
let levelIndex = 0;
let paused = false;
let rafId = null;
let lastTs = 0;
let lastTickSecond = -1;
let hintPath = null;
let hintTimer = null;
let input = null;

// loadProgress reads stars and bests from localStorage, guarded:
// private mode and odd browsers simply start fresh.
function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { stars: {}, dailyDone: false, dailyScore: 0, endlessBest: 0, ...JSON.parse(raw) };
  } catch { /* fresh progress below */ }
  return { stars: {}, dailyDone: false, dailyScore: 0, endlessBest: 0 };
}

let progress = loadProgress();

// saveProgress persists the campaign record after a finished game.
function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch { /* progress is a courtesy, never a requirement */ }
}

// nextEndlessSeed deals each endless run a fresh board from a
// stored run counter — varied, yet still a seeded stream.
function nextEndlessSeed() {
  progress.endlessRuns = (progress.endlessRuns || 0) + 1;
  saveProgress();
  return 424242 + progress.endlessRuns * 104729;
}

// todayInt is the local calendar date as YYYYMMDD, the daily seed.
function todayInt() {
  const now = new Date();
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

// verdictFor classifies the traced word for the live word bar.
function verdictFor(state) {
  const word = selectionWord(state);
  if (word.length < 3) return "";
  if (state.foundSet.has(word)) return "repeat";
  return isWord(word) ? "ok" : "bad";
}

// paintGame refreshes everything the game screen shows.
function paintGame() {
  paintBoard(game, { hintPath });
  paintHUD(game);
  paintWordsRail(game);
  paintCurrentWord(game, verdictFor(game));
}

// startGame deals a state and brings the game screen forward.
function startGame(state, index = 0) {
  game = state;
  levelIndex = index;
  paused = false;
  hintPath = null;
  lastTickSecond = -1;
  setPausedVeil(false);
  showScreen("game");
  paintGame();
  showMessage(game.config.fuseCount
    ? "Drag a word. Sparks ignite neighbors — spell through fuses before they hit 0!"
    : "Drag across letters to spell a word. Longer words pay far more!");
  startClock();
}

// startClock runs the animation-frame heartbeat: tick the engine,
// repaint the HUD, warn through the final seconds, end on time.
function startClock() {
  cancelAnimationFrame(rafId);
  lastTs = performance.now();
  const step = (ts) => {
    rafId = requestAnimationFrame(step);
    if (!game || game.status !== "playing") return;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (paused || document.hidden) return;
    tick(game, dt);
    paintHUD(game);
    const second = Math.ceil(game.timeLeft);
    if (second <= 5 && second >= 1 && second !== lastTickSecond) {
      lastTickSecond = second;
      tickSound();
    }
    if (game.status !== "playing") finishGame();
  };
  rafId = requestAnimationFrame(step);
}

// onPathChanged repaints after every drag step and ticks the
// rising click as the path grows.
function onPathChanged() {
  if (!game) return;
  hintPath = null;
  paintBoard(game);
  paintCurrentWord(game, verdictFor(game));
  clickSound(game.path.length);
}

// onSubmit plays the traced word: burst first, consequences after.
function onSubmit() {
  if (!game || game.status !== "playing" || paused) return;
  const result = submitSelection(game);
  input.resetTyped();
  if (!result.ok) {
    invalidSound();
    showMessage(result.message, "bad");
    paintBoard(game);
    paintCurrentWord(game, verdictFor(game));
    const board = document.getElementById("board");
    board.classList.remove("shake");
    void board.offsetWidth;
    board.classList.add("shake");
    return;
  }
  wordSound(result.comboMult);
  if (result.ignited.length) sparkSound();
  if (result.blasts.length) blastSound();
  showBanner(
    `${result.word.toUpperCase()} +${result.points}${result.comboMult > 1 ? ` 🔥×${result.comboMult}` : ""}`,
    result.blasts.length ? "blast" : "good",
  );
  paintBurst(game, result);
  paintHUD(game);
  const notes = [];
  if (result.ignited.length) notes.push(`Spark ignited ${result.ignited.length} tile${result.ignited.length > 1 ? "s" : ""} (+${result.sparkBonus})`);
  if (result.defused.length) notes.push(`Fuse defused +${result.fuseBonus}`);
  if (result.blasts.length) notes.push("A fuse blasted its row! −3s");
  if (result.timeBonus > 0) notes.push(`+${result.timeBonus}s on the clock`);
  showMessage(notes.length ? notes.join(" · ") : "Nice. Keep the streak alive — next word within 6s combos!", "good");
  setTimeout(() => {
    if (!game) return;
    const beforeIds = new Set(result.before.map((t) => t.id));
    const fresh = new Set(game.tiles.filter((t) => !beforeIds.has(t.id)).map((t) => t.id));
    paintBoard(game, { hintPath, fresh });
    paintHUD(game);
    paintWordsRail(game);
    paintCurrentWord(game, verdictFor(game));
    if (game.status !== "playing") finishGame();
  }, 300);
}

// onHint flashes a real findable word, at the engine's price.
function onHint() {
  if (!game || game.status !== "playing" || paused) return;
  const found = hint(game);
  if (!found) {
    // The collapse proof guarantees a fresh word, so this is only a
    // guard for a game that ended between the click and the hint.
    showMessage("That game just ended — start a fresh board!", "warn");
    return;
  }
  hintPath = found.path;
  paintBoard(game, { hintPath });
  paintHUD(game);
  showMessage(`Hint: "${found.word.toUpperCase()}" is hiding here (−50).`, "warn");
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => {
    hintPath = null;
    if (game) paintBoard(game);
  }, 2600);
}

// onTypedMiss tells the typist the board cannot spell that yet.
function onTypedMiss(candidate) {
  showMessage(`No path spells "${candidate.toUpperCase()}" on this board.`, "bad");
}

// onPauseToggle freezes or resumes the clock under a veil.
function onPauseToggle() {
  if (!game || game.status !== "playing") return;
  paused = !paused;
  setPausedVeil(paused);
  document.getElementById("btn-pause").textContent = paused ? "▶ Resume" : "⏸ Pause";
}

// finishGame banks the result and shows the report card.
function finishGame() {
  cancelAnimationFrame(rafId);
  if (game.mode === "level") {
    const stars = starsFor(game);
    if (stars > (progress.stars[levelIndex] || 0)) progress.stars[levelIndex] = stars;
  } else if (game.mode === "daily") {
    progress.dailyDone = game.status === "won" || progress.dailyDone;
    progress.dailyScore = Math.max(progress.dailyScore, game.score);
  } else if (game.mode === "endless") {
    progress.endlessBest = Math.max(progress.endlessBest, game.score);
  }
  saveProgress();
  if (game.status === "won") winSound(); else loseSound();
  paintEndScreen(game);
  const nextBtn = document.getElementById("btn-next");
  nextBtn.classList.toggle("hidden", !(game.mode === "level" && game.status === "won" && levelIndex < LEVELS.length - 1));
  showScreen("end");
}

// goMenu returns to the campaign map with fresh progress painted.
function goMenu() {
  cancelAnimationFrame(rafId);
  game = null;
  paintLevelMap(progress);
  showScreen("menu");
}

// wireButtons connects every button on the three screens.
function wireButtons() {
  document.getElementById("btn-submit").addEventListener("click", onSubmit);
  document.getElementById("btn-clear").addEventListener("click", () => {
    if (!game) return;
    game.path = [];
    input.resetTyped();
    onPathChanged();
  });
  document.getElementById("btn-hint").addEventListener("click", onHint);
  document.getElementById("btn-pause").addEventListener("click", onPauseToggle);
  document.getElementById("btn-menu").addEventListener("click", goMenu);
  document.getElementById("btn-end-menu").addEventListener("click", goMenu);
  document.getElementById("btn-replay").addEventListener("click", () => {
    if (game.mode === "level") startGame(createLevelGame(levelIndex), levelIndex);
    else if (game.mode === "daily") startGame(createDailyGame(todayInt()));
    else startGame(createEndlessGame(nextEndlessSeed()));
  });
  document.getElementById("btn-next").addEventListener("click", () =>
    startGame(createLevelGame(levelIndex + 1), levelIndex + 1));
  document.getElementById("btn-daily").addEventListener("click", () =>
    startGame(createDailyGame(todayInt())));
  document.getElementById("btn-endless").addEventListener("click", () =>
    startGame(createEndlessGame(nextEndlessSeed())));
  document.getElementById("btn-continue").addEventListener("click", () => {
    const next = LEVELS.findIndex((_, i) => !(progress.stars[i] > 0));
    const at = next < 0 ? LEVELS.length - 1 : next;
    startGame(createLevelGame(at), at);
  });
  document.getElementById("level-map").addEventListener("click", (event) => {
    const card = event.target.closest(".level-card");
    if (!card || card.disabled) return;
    const at = Number(card.dataset.level);
    startGame(createLevelGame(at), at);
  });
  const muteBtn = document.getElementById("btn-mute");
  muteBtn.addEventListener("click", () => {
    const nowMuted = muteBtn.dataset.muted !== "1";
    muteBtn.dataset.muted = nowMuted ? "1" : "0";
    muteBtn.textContent = nowMuted ? "🔇 Sound off" : "🔊 Sound on";
    setMuted(nowMuted);
  });
}

// boot reads the URL: ?shot= builds a screenshot scene, ?selftest=1
// runs the engine proof, anything else opens the menu.
function boot() {
  initRender();
  wireButtons();
  input = attachInput(document.getElementById("board"), {
    state: () => game,
    onPathChanged,
    onSubmit,
    onHint,
    onPauseToggle,
    onTypedMiss,
  });
  const params = new URLSearchParams(location.search);
  if (params.has("selftest")) {
    setMuted(true);
    const report = runSelfTest();
    const pre = document.getElementById("selftest-output");
    pre.textContent = `SELFTEST ${report.passed === report.total ? "PASS" : "FAIL"} ${report.passed}/${report.total}\n` + report.lines.join("\n");
    pre.classList.remove("hidden");
    document.title = `SELFTEST ${report.passed}/${report.total}`;
    window.__selftest = report;
    return;
  }
  if (params.has("shot")) {
    setMuted(true);
    game = buildScene(params.get("shot"));
    window.__shotReady = true;
    return;
  }
  paintLevelMap(progress);
  showScreen("menu");
}

boot();
