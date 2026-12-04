// WORDLINK boot: wires the engine to the interface, runs the per-link
// timer, handles keyboard play, and sets up the deterministic scenes the
// entry's screenshots are taken from (?shot=cover|play|win|levels).

import { LEVELS } from './chain-data.js';
import {
  buildGraph, makeRng, createGame, currentPuzzle, submitGuess, useHint,
  tick, starsFor, endlessLevel, dailyLevel, seedFromString, checkGuess,
} from './engine.js';
import {
  showScreen, renderBoard, renderSolvedBoard, renderHud, renderTimer,
  renderFeedback, clearFeedback, renderHome, renderResult, markSolvedTiles,
  shakeBoard,
} from './ui.js';

const graph = buildGraph();
const $ = (id) => document.getElementById(id);

let game = null;
let typed = '';
let busy = false;
let shotMode = false; // screenshot states: no celebration timers       // true during solve/lose transitions
let rafId = null;
let lastStamp = 0;
let currentLevelIndex = -1;

// --- saved progress (stars per level, daily completion) ---
const progress = loadProgress();
function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem('wordlink-progress-v1')) || { stars: {}, dailyDone: '' };
  } catch { return { stars: {}, dailyDone: '' }; }
}
function saveProgress() {
  try { localStorage.setItem('wordlink-progress-v1', JSON.stringify(progress)); } catch { /* private mode */ }
}
function todayText() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// --- run control ---
function startRun(level, levelIndex = -1, seedOverride = null) {
  stopTimer();
  currentLevelIndex = levelIndex;
  game = createGame(graph, level, makeRng(seedOverride ?? level.seed));
  typed = '';
  busy = false;
  clearFeedback();
  showScreen('game');
  renderBoard(game, typed);
  renderHud(game);
  renderTimer(game);
  $('kbd').focus();
  startTimer();
}

function startTimer() {
  lastStamp = performance.now();
  const step = (now) => {
    rafId = requestAnimationFrame(step);
    if (!game || game.status !== 'playing' || busy || document.hidden) {
      lastStamp = now;
      return;
    }
    const dt = Math.min(0.25, (now - lastStamp) / 1000);
    lastStamp = now;
    const event = tick(graph, game, dt);
    renderTimer(game);
    if (event.type === 'timeout' || event.type === 'lost' || event.type === 'won') {
      onTimeout(event);
    }
  };
  rafId = requestAnimationFrame(step);
}

function stopTimer() {
  if (rafId !== null) cancelAnimationFrame(rafId);
  rafId = null;
}

function onTimeout(event) {
  renderFeedback(event);
  renderHud(game);
  typed = '';
  busy = true;
  setTimeout(() => {
    busy = false;
    if (game.status === 'playing') {
      renderBoard(game, typed);
      renderTimer(game);
    } else {
      finishRun();
    }
  }, 1400);
}

function finishRun() {
  stopTimer();
  if (game.status === 'won') {
    if (currentLevelIndex >= 0) {
      const s = starsFor(game);
      if (s > (progress.stars[currentLevelIndex] || 0)) progress.stars[currentLevelIndex] = s;
    }
    if (game.level.daily) progress.dailyDone = game.level.daily;
    saveProgress();
  }
  renderResult(game);
  showScreen('result');
}

function doSubmit() {
  if (!game || game.status !== 'playing' || busy || !typed) return;
  const event = submitGuess(graph, game, typed);
  renderFeedback(event);
  renderHud(game);
  if (event.type === 'solved' || event.type === 'won') {
    typed = event.b;
    renderSolvedBoard(event);
    markSolvedTiles();
    if (shotMode) return; // screenshot states render explicitly afterwards
    busy = true;
    setTimeout(() => {
      busy = false;
      typed = '';
      if (game.status === 'playing') {
        renderBoard(game, typed);
        renderTimer(game);
      } else {
        finishRun();
      }
    }, 950);
  } else if (event.type === 'wrong') {
    shakeBoard();
    busy = true;
    setTimeout(() => { busy = false; typed = ''; renderBoard(game, typed); }, 450);
  } else if (event.type === 'lost') {
    shakeBoard();
    busy = true;
    setTimeout(() => { busy = false; finishRun(); }, 1600);
  }
}

function doHint() {
  if (!game || game.status !== 'playing' || busy) return;
  const event = useHint(graph, game);
  if (event.type === 'hint') {
    typed = event.prefix;
    renderFeedback(event);
    renderBoard(game, typed);
    renderHud(game);
  }
}

function goHome() {
  stopTimer();
  game = null;
  renderHome(progress, progress.dailyDone === todayText());
  showScreen('home');
}

// --- input ---
document.addEventListener('keydown', (e) => {
  if (!game || $('screen-game').classList.contains('hidden')) return;
  if (e.key === 'Escape') { goHome(); return; }
  if (busy) return;
  if (e.key === 'Enter') { e.preventDefault(); doSubmit(); }
  else if (e.key === 'Backspace') {
    e.preventDefault();
    typed = typed.slice(0, -1);
    renderBoard(game, typed);
  } else if (e.key === '?') { doHint(); }
  else if (/^[a-zA-Z]$/.test(e.key) && typed.length < 14) {
    typed += e.key.toUpperCase();
    renderBoard(game, typed);
  }
});
$('kbd').addEventListener('input', () => { $('kbd').value = ''; });
$('board').addEventListener('click', () => $('kbd').focus());
$('btn-submit').addEventListener('click', doSubmit);
$('btn-hint').addEventListener('click', doHint);
$('btn-quit').addEventListener('click', goHome);
$('btn-menu').addEventListener('click', goHome);
$('btn-replay').addEventListener('click', () => {
  if (game) startRun(game.level, currentLevelIndex);
});
$('btn-next').addEventListener('click', () => {
  const next = currentLevelIndex + 1;
  if (next < LEVELS.length) startRun(LEVELS[next], next);
  else goHome();
});
$('btn-daily').addEventListener('click', () => startRun(dailyLevel(todayText())));
$('btn-endless').addEventListener('click', () => {
  const seed = seedFromString('wordlink-endless-' + Date.now());
  startRun(endlessLevel(seed));
});
$('level-grid').addEventListener('click', (e) => {
  const card = e.target.closest('[data-level]');
  if (card) startRun(LEVELS[Number(card.dataset.level)], Number(card.dataset.level));
});

// --- deterministic screenshot scenes ---
function setupShot(name) {
  stopTimer();
  shotMode = true;
  document.body.classList.add('no-anim'); // settled frames for screenshots
  if (name === 'cover' || name === 'levels') {
    progress.stars = { 0: 3, 1: 3, 2: 2, 3: 3, 4: 1 };
    progress.dailyDone = name === 'levels' ? todayText() : '';
    renderHome(progress, progress.dailyDone === todayText());
    showScreen('home');
    if (name === 'levels') {
      // frame the level map: collapse the how-to panel instead of scrolling
      document.querySelector('.howto').style.display = 'none';
    }
    return;
  }
  if (name === 'play') {
    const level = LEVELS[2]; // Kitchen Table
    game = createGame(graph, level, makeRng(level.seed));
    currentLevelIndex = 2;
    // solve the first three links cleanly for a streak of 3
    let lastEvent = null;
    for (let i = 0; i < 3; i++) {
      lastEvent = submitGuess(graph, game, currentPuzzle(game).answer);
    }
    typed = currentPuzzle(game).answer.slice(0, 2);
    game.timeLeft = level.seconds * 0.55;
    showScreen('game');
    renderBoard(game, typed);
    renderHud(game);
    renderTimer(game);
    renderFeedback(lastEvent);
    return;
  }
  if (name === 'win') {
    const level = LEVELS[0];
    game = createGame(graph, level, makeRng(level.seed));
    currentLevelIndex = 0;
    let guard = 0;
    while (game.status === 'playing' && guard++ < 20) {
      submitGuess(graph, game, currentPuzzle(game).answer);
    }
    renderResult(game);
    showScreen('result');
  }
}

// --- scripted self-test (?selftest=1): plays the real UI end to end ---
function runSelfTest() {
  const results = [];
  const check = (name, cond) => results.push({ name, pass: Boolean(cond) });
  stopTimer();

  // 1. every level generates and is winnable with canonical answers
  for (const lv of LEVELS) {
    const g = createGame(graph, lv, makeRng(lv.seed));
    let guard = 0;
    while (g.status === 'playing' && guard++ < 40) submitGuess(graph, g, currentPuzzle(g).answer);
    check(`level ${lv.name} winnable`, g.status === 'won' && starsFor(g) === 3);
  }

  // 2. wrong guess costs a heart and reports both sides
  const g2 = createGame(graph, LEVELS[0], makeRng(LEVELS[0].seed));
  const wrong = submitGuess(graph, g2, 'ZZZZ');
  check('wrong guess costs heart', wrong.type === 'wrong' && g2.hearts === 2);

  // 3. one-sided feedback: FLOWER links SUN but not DAY (fixed words, so
  // the check holds whatever chain a level seed walks)
  const part = checkGuess(graph, 'SUN', 'FLOWER', 'DAY');
  const part2 = checkGuess(graph, 'DAY', 'FLOWER', 'POT');
  check('one-sided feedback', part.leftOk === true && part.rightOk === false &&
    part2.leftOk === false && part2.rightOk === true);

  // 4. hint reveals a letter and costs points
  const g4 = createGame(graph, LEVELS[0], makeRng(LEVELS[0].seed));
  submitGuess(graph, g4, currentPuzzle(g4).answer);
  const scoreBefore = g4.score;
  const hint = useHint(graph, g4);
  check('hint reveals + costs', hint.type === 'hint' && hint.prefix.length === 1 && g4.score === scoreBefore - 30);

  // 5. timeout costs a heart, reveals the answer, advances
  const g5 = createGame(graph, LEVELS[0], makeRng(LEVELS[0].seed));
  const t = tick(graph, g5, 999);
  check('timeout advances', t.type === 'timeout' && g5.hearts === 2 && g5.index === 1 && g5.history[0].missed);

  // 6. three wrong guesses end the run
  const g6 = createGame(graph, LEVELS[0], makeRng(LEVELS[0].seed));
  submitGuess(graph, g6, 'QQ'); submitGuess(graph, g6, 'QQ');
  const last = submitGuess(graph, g6, 'QQ');
  check('three wrong = lost', last.type === 'lost' && g6.status === 'lost' && Boolean(last.answer));

  // 7. endless chain survives 40 solves
  const g7 = createGame(graph, endlessLevel(7), makeRng(7));
  let solves = 0;
  while (g7.status === 'playing' && solves < 40) {
    if (submitGuess(graph, g7, currentPuzzle(g7).answer).type !== 'solved') break;
    solves++;
  }
  check('endless survives 40 solves', solves === 40 && g7.status === 'playing');

  // 8. UI drive: type the answer, submit with Enter, score moves
  startRun(LEVELS[0], 0);
  stopTimer();
  typed = currentPuzzle(game).answer;
  renderBoard(game, typed);
  doSubmit();
  check('UI submit solves', game.score > 0 && game.history.length === 1);
  check('UI feedback shows compounds', $('feedback').textContent.includes('✓'));

  const passed = results.filter((r) => r.pass).length;
  const allPass = passed === results.length;
  document.title = allPass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
  const box = $('selftest-results');
  box.classList.remove('hidden');
  box.textContent = JSON.stringify({ pass: allPass, passed, total: results.length, results });
}

// --- boot ---
const params = new URLSearchParams(location.search);
if (params.has('selftest')) {
  runSelfTest();
} else if (params.has('shot')) {
  setupShot(params.get('shot'));
} else {
  goHome();
}
