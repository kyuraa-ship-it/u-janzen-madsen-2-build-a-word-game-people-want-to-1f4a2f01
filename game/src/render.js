// render.js — everything SPARKSPELL paints, and nothing it decides.
//
// The engine reports state; this file turns state into pixels: the
// tile grid with its spark stars and fuse badges, the glowing path
// line, the HUD bars, feedback banners, the end-of-level report and
// the level map. It holds no game rules — if a number looks wrong,
// the engine said it; if it looks ugly, this file did it.

import { LETTER_VALUES } from "./letters.js";
import { LEVELS, accuracy, comboMultiplier, selectionWord, starsFor } from "./engine.js";

const els = {};

// initRender caches every element the painters need, once.
export function initRender() {
  const ids = [
    "screen-menu", "screen-game", "screen-end", "board", "path-line",
    "hud-level", "hud-score", "hud-target", "target-fill", "timer-fill",
    "timer-text", "combo-badge", "current-word", "message-line",
    "words-rail", "banner", "level-map", "end-title", "end-stars",
    "end-score", "end-stats", "end-words", "daily-card-note",
    "endless-card-note", "pause-veil", "campaign-stars", "campaign-fill",
  ];
  for (const id of ids) els[id] = document.getElementById(id);
  return els;
}

// showScreen brings one of the three screens forward.
export function showScreen(name) {
  for (const key of ["menu", "game", "end"]) {
    els[`screen-${key}`].classList.toggle("hidden", key !== name);
  }
}

// tileClass names every visual state a tile can wear: selected in
// the path (with its order), a spark, a fuse (danger at two or
// less), hinted, bursting, or freshly rained in.
function tileClass(tile, index, state, opts) {
  const classes = ["tile"];
  const at = state.path.indexOf(index);
  if (at >= 0) classes.push("selected");
  if (tile.spark) classes.push("spark");
  if (tile.fuse > 0) classes.push(tile.fuse <= 2 ? "fuse danger" : "fuse");
  if (opts.hintPath && opts.hintPath.includes(index)) classes.push("hinted");
  if (opts.burst && opts.burst.includes(index)) classes.push("burst");
  if (opts.ignited && opts.ignited.includes(index)) classes.push("ignited");
  if (opts.frozenBurst && opts.frozenBurst.includes(index)) classes.push("burst-frozen");
  if (opts.frozenIgnited && opts.frozenIgnited.includes(index)) classes.push("ignited-frozen");
  if (opts.fresh && opts.fresh.has(tile.id)) classes.push("fresh");
  return classes.join(" ");
}

// paintBoard draws the 6x6 grid from tile data. It accepts a tile
// list separate from the state so a burst can be painted from the
// pre-collapse snapshot before the new board rains in.
export function paintBoard(state, opts = {}) {
  const tiles = opts.tiles || state.tiles;
  const board = els.board;
  board.innerHTML = "";
  tiles.forEach((tile, index) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = tileClass(tile, index, state, opts);
    cell.dataset.index = index;
    cell.setAttribute("aria-label",
      `letter ${tile.letter.toUpperCase()}${tile.spark ? ", spark tile" : ""}${tile.fuse > 0 ? `, fuse at ${tile.fuse}` : ""}`);
    const order = state.path.indexOf(index);
    cell.innerHTML =
      `<span class="letter">${tile.letter.toUpperCase()}</span>` +
      `<span class="value">${LETTER_VALUES[tile.letter]}</span>` +
      (tile.spark ? `<span class="spark-star">★</span>` : "") +
      (tile.fuse > 0 ? `<span class="fuse-badge">${tile.fuse}</span>` : "") +
      (order >= 0 ? `<span class="order">${order + 1}</span>` : "");
    board.appendChild(cell);
  });
  paintPathLine(state);
}

// paintPathLine draws the glowing ribbon through the selected
// tiles' centers, so a drag reads as one gesture, not six dots.
export function paintPathLine(state) {
  const svg = els["path-line"];
  const size = state.size;
  const cell = 100 / size;
  const points = state.path
    .map((i) => `${(i % size) * cell + cell / 2},${Math.floor(i / size) * cell + cell / 2}`)
    .join(" ");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.innerHTML = state.path.length > 1
    ? `<polyline points="${points}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`
    : "";
}

// paintCurrentWord shows the word being traced, its live value, and
// whether the dictionary would accept it right now.
export function paintCurrentWord(state, verdict) {
  const word = selectionWord(state);
  const el = els["current-word"];
  if (!word) {
    el.innerHTML = `<span class="word-empty">Drag across letters to spell a word</span>`;
    return;
  }
  const shown = word.toUpperCase().split("").join(" ");
  const tag = word.length < 3
    ? `<span class="word-tag short">${3 - word.length} more</span>`
    : verdict === "ok"
      ? `<span class="word-tag ok">release to play ✓</span>`
      : verdict === "repeat"
        ? `<span class="word-tag repeat">already found</span>`
        : `<span class="word-tag bad">not a word</span>`;
  el.innerHTML = `<span class="word-live ${verdict || ""}">${shown}</span> ${tag}`;
}

// paintHUD refreshes score, target progress, the clock and the
// combo badge. The timer bar turns red under ten seconds.
export function paintHUD(state) {
  els["hud-level"].textContent = state.mode === "level"
    ? `Level ${LEVELS.indexOf(state.config) + 1} · ${state.config.name}`
    : state.config.name;
  els["hud-score"].textContent = state.score.toLocaleString("en-US");
  els["hud-target"].textContent = state.mode === "endless"
    ? "survive!"
    : `target ${state.target.toLocaleString("en-US")}`;
  const pct = state.mode === "endless"
    ? 100
    : Math.min(100, (state.score / state.target) * 100);
  els["target-fill"].style.width = `${pct}%`;
  const seconds = Math.max(0, Math.ceil(state.timeLeft));
  els["timer-text"].textContent = `${seconds}s`;
  els["timer-fill"].style.width = `${Math.min(100, (state.timeLeft / state.config.seconds) * 100)}%`;
  els["timer-fill"].classList.toggle("low", state.timeLeft <= 10);
  const mult = comboMultiplier(state);
  els["combo-badge"].textContent = state.streak > 1 ? `🔥 COMBO ×${mult}` : "";
  els["combo-badge"].classList.toggle("hidden", state.streak <= 1);
}

// paintWordsRail lists the words found this game, newest first,
// each with the points it earned.
export function paintWordsRail(state) {
  const rail = els["words-rail"];
  if (!state.wordsFound.length) {
    rail.innerHTML = `<span class="rail-empty">Found words land here</span>`;
    return;
  }
  rail.innerHTML = [...state.wordsFound].reverse()
    .map((w) => `<span class="rail-word">${w.word.toUpperCase()} <b>+${w.points}</b></span>`)
    .join("");
}

// showMessage writes the one-line explanation under the board:
// why a word failed, what a spark just did, what to do next.
export function showMessage(text, kind = "") {
  const el = els["message-line"];
  el.textContent = text;
  el.className = `message-line ${kind}`;
}

// showBanner pops the big center feedback — "SPARK +486 ×3" — and
// lets it fade. Scenes pin it visible for screenshots.
export function showBanner(text, kind = "good", pinned = false) {
  const el = els.banner;
  el.textContent = text;
  el.className = `banner show ${kind}${pinned ? " pinned" : ""}`;
  if (!pinned) {
    clearTimeout(showBanner.timer);
    showBanner.timer = setTimeout(() => el.classList.remove("show"), 1100);
  }
}

// paintBurst freezes the moment of scoring: the old board with the
// cleared tiles bursting and the ignited sparks flaring, before
// main.js repaints the collapsed board a beat later. With `frozen`
// the burst holds mid-flare instead of animating away (scenes).
export function paintBurst(state, result, frozen = false) {
  paintBoard(state, {
    tiles: result.before,
    burst: frozen ? [] : result.cleared,
    ignited: frozen ? [] : result.ignited,
    frozenBurst: frozen ? result.cleared : [],
    frozenIgnited: frozen ? result.ignited : [],
  });
}

// paintPlayedWord shows a just-scored word in the word bar with its
// points, the beat after a burst before the next drag begins.
export function paintPlayedWord(word, points) {
  els["current-word"].innerHTML =
    `<span class="word-live ok">${word.toUpperCase().split("").join(" ")}</span>` +
    ` <span class="word-tag ok">+${points} ✓</span>`;
}

// paintEndScreen fills the report card: verdict, stars, score,
// best word, accuracy, spark and fuse tallies, and every word found.
export function paintEndScreen(state) {
  const won = state.status === "won";
  els["end-title"].textContent = state.mode === "endless"
    ? "Time! Endless run over"
    : won ? "Level cleared! 🎉" : "Out of time";
  const stars = starsFor(state);
  els["end-stars"].innerHTML = state.mode === "endless"
    ? ""
    : [1, 2, 3].map((n) => `<span class="star ${n <= stars ? "lit" : ""}">★</span>`).join("");
  els["end-score"].textContent = state.score.toLocaleString("en-US");
  const best = state.bestWord
    ? `${state.bestWord.word.toUpperCase()} (+${state.bestWord.points})`
    : "—";
  els["end-stats"].innerHTML = [
    ["Best word", best],
    ["Words found", state.validSubmissions],
    ["Accuracy", `${Math.round(accuracy(state) * 100)}%`],
    ["Sparks ignited", state.sparksIgnited],
    ["Fuses defused", state.fusesDefused],
    ["Fuses blasted", state.fusesBlasted],
    ...(state.mode === "endless" ? [] : [["Target", state.target.toLocaleString("en-US")]]),
  ].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join("");
  els["end-words"].innerHTML = state.wordsFound.length
    ? [...state.wordsFound].sort((a, b) => b.points - a.points)
      .map((w) => `<span class="rail-word">${w.word.toUpperCase()} <b>+${w.points}</b></span>`).join("")
    : `<span class="rail-empty">No words found this time</span>`;
}

// paintLevelMap draws the campaign: twelve level cards carrying
// their earned stars, plus notes on the Daily and Endless cards.
export function paintLevelMap(progress) {
  els["level-map"].innerHTML = LEVELS.map((level, i) => {
    const stars = progress.stars[i] || 0;
    const locked = i > 0 && !(progress.stars[i - 1] > 0) && !progress.unlockedAll;
    return `<button type="button" class="level-card ${locked ? "locked" : ""}" data-level="${i}" ${locked ? "disabled" : ""}>
      <span class="level-num">LEVEL ${i + 1}</span>
      <span class="level-name">${level.name}</span>
      <span class="level-meta">${level.target.toLocaleString("en-US")} pts · ${level.seconds}s${level.fuseCount ? ` · ${level.fuseCount} fuse${level.fuseCount > 1 ? "s" : ""}` : ""}</span>
      <span class="level-stars">${[1, 2, 3].map((n) => `<span class="star ${n <= stars ? "lit" : ""}">★</span>`).join("")}</span>
    </button>`;
  }).join("");
  const earned = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  els["campaign-stars"].textContent = `★ ${earned} / ${LEVELS.length * 3}`;
  els["campaign-fill"].style.width = `${(earned / (LEVELS.length * 3)) * 100}%`;
  els["daily-card-note"].textContent = progress.dailyDone
    ? `Today's board cleared · ${progress.dailyScore.toLocaleString("en-US")} pts`
    : "One shared board a day · 1,750 pts to clear";
  els["endless-card-note"].textContent = progress.endlessBest
    ? `Best run ${progress.endlessBest.toLocaleString("en-US")} pts`
    : "No target. The clock only refills through long words";
}

// setPausedVeil covers the board while paused so the clock cannot
// be studied for free.
export function setPausedVeil(paused) {
  els["pause-veil"].classList.toggle("hidden", !paused);
}
