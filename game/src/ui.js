// WORDLINK interface: renders engine state into the page and turns engine
// events into readable feedback. No game rules live here.

import { LEVELS } from './chain-data.js';
import { currentPuzzle, starsFor } from './engine.js';

const $ = (id) => document.getElementById(id);

export function showScreen(name) {
  for (const s of ['home', 'game', 'result']) {
    $('screen-' + s).classList.toggle('hidden', s !== name);
  }
}

// --- letter tiles ---
function tilesFor(word, cls = '') {
  return [...word].map((ch) => `<span class="tile ${cls}">${ch}</span>`).join('');
}

export function renderBoard(game, typed) {
  if (!game.level.endless && game.index >= game.level.links) return; // run finished
  const { a, c, answer } = currentPuzzle(game);
  $('word-left').innerHTML = tilesFor(a);
  $('word-right').innerHTML = tilesFor(c);
  $('prompt').innerHTML = `Find the word that links <b>${a}</b> and <b>${c}</b>`;
  const count = Math.max(answer.length, typed.length);
  let html = '';
  for (let i = 0; i < count; i++) {
    if (i < typed.length) {
      html += `<span class="tile filled">${typed[i]}</span>`;
    } else if (i < game.revealed) {
      html += `<span class="tile ghost">${answer[i]}</span>`;
    } else if (i === typed.length) {
      html += '<span class="tile caret"></span>';
    } else {
      html += '<span class="tile"></span>';
    }
  }
  $('word-link').innerHTML = html;
}

// The just-solved puzzle, shown during the brief celebration pause. Renders
// from the solve event, not the (already advanced) current puzzle.
export function renderSolvedBoard(event) {
  $('word-left').innerHTML = tilesFor(event.a);
  $('word-right').innerHTML = tilesFor(event.c);
  $('word-link').innerHTML = [...event.b].map((ch) => `<span class="tile filled">${ch}</span>`).join('');
  $('prompt').innerHTML = `<b>${event.a + event.b}</b> &middot; <b>${event.b + event.c}</b>`;
}

export function markSolvedTiles() {
  document.querySelectorAll('#word-link .tile').forEach((t) => {
    t.classList.add('pop');
  });
}

export function shakeBoard() {
  const board = $('board');
  board.classList.remove('shake');
  void board.offsetWidth; // restart the animation
  board.classList.add('shake');
}

// --- HUD ---
export function renderHud(game) {
  $('hud-level').textContent = game.level.name;
  $('hud-progress').textContent = game.level.endless
    ? `Link ${game.index + 1} · endless`
    : `Link ${Math.min(game.index + 1, game.level.links)} of ${game.level.links}`;
  const maxHearts = game.level.hearts;
  let hearts = '';
  for (let i = 0; i < maxHearts; i++) {
    hearts += i < game.hearts ? '<span>&#10084;</span>' : '<span class="lost">&#10084;</span>';
  }
  $('hud-hearts').innerHTML = hearts;
  $('hud-streak').textContent = game.streak >= 2 ? `\u{1F525} ×${game.streak}` : '';
  $('hud-score').textContent = String(game.score);
  renderDots(game);
  renderChips(game);
}

function renderDots(game) {
  const total = game.level.endless ? Math.min(game.history.length + 1, 30) : game.level.links;
  let html = '';
  for (let i = 0; i < total; i++) {
    let cls = 'chain-dot';
    if (i < game.history.length) cls += game.history[i].missed ? ' missed' : ' done';
    else if (i === game.index) cls += ' current';
    html += `<span class="${cls}"></span>`;
  }
  $('chain-dots').innerHTML = html;
}

function renderChips(game) {
  const label = game.history.length > 0
    ? '<span class="chip" style="background:transparent;border:none;color:#cfc7ae">Your chain so far:</span>'
    : '';
  $('chain-chips').innerHTML = label + game.history.map((h) => {
    const text = `${h.a} + <b>${h.b}</b> + ${h.c}`;
    return `<span class="chip${h.missed ? ' missed' : ''}">${text}${h.missed ? ' (missed)' : ''}</span>`;
  }).join('');
}

export function renderTimer(game) {
  const frac = Math.max(0, Math.min(1, game.timeLeft / game.level.seconds));
  const bar = $('timer-bar');
  bar.style.width = (frac * 100).toFixed(1) + '%';
  bar.className = 'timer-bar' + (frac < 0.25 ? ' danger' : frac < 0.5 ? ' warn' : '');
}

// --- feedback banner: the readable answer to every guess ---
export function renderFeedback(event) {
  const el = $('feedback');
  if (!event) { el.textContent = ''; el.className = 'feedback'; return; }
  const left = event.a + event.b;
  const right = event.b + event.c;
  if (event.type === 'solved' || event.type === 'won') {
    el.className = 'feedback good';
    el.innerHTML = `${left} &#10003; &middot; ${right} &#10003; <span class="points">+${event.points}</span>` +
      (event.streak >= 2 ? ` \u{1F525}×${event.streak}` : '');
  } else if (event.type === 'wrong' || event.type === 'lost') {
    if (event.leftOk && !event.rightOk) {
      el.className = 'feedback partial';
      el.innerHTML = `${left} &#10003; &mdash; but ${right} &#10007; isn't a word. One side fits!`;
    } else if (!event.leftOk && event.rightOk) {
      el.className = 'feedback partial';
      el.innerHTML = `${left} &#10007; isn't a word &mdash; but ${right} &#10003; fits!`;
    } else {
      el.className = 'feedback bad';
      el.innerHTML = `${left} &#10007; &middot; ${right} &#10007; &mdash; neither side works.`;
    }
    if (event.type === 'lost' && event.answer) {
      el.innerHTML += ` The link was <b>${event.answer}</b>.`;
    }
  } else if (event.type === 'timeout') {
    el.className = 'feedback bad';
    el.innerHTML = `&#9200; Time! The link was <b>${event.b}</b>: ${left} &#10003; &middot; ${right} &#10003;`;
  } else if (event.type === 'hint') {
    el.className = 'feedback partial';
    el.textContent = `Hint: the link starts with ${event.prefix}…`;
  }
}

export function clearFeedback() {
  const el = $('feedback');
  el.textContent = '';
  el.className = 'feedback';
}

// --- home: level grid + daily state ---
export function renderHome(progress, dailyDone) {
  $('daily-sub').textContent = dailyDone
    ? 'Done today — come back tomorrow for a new chain'
    : '8 links · same for everyone today';
  $('level-grid').innerHTML = LEVELS.map((lv, i) => {
    const stars = progress.stars[i] || 0;
    const starText = '★'.repeat(stars) + '<span style="color:#39436e">' + '★'.repeat(3 - stars) + '</span>';
    return `<button class="level-card" data-level="${i}">
      <span class="level-num">LEVEL ${i + 1}</span>
      <span class="level-name">${lv.name}</span>
      <span class="level-meta">${lv.links} links · ${lv.seconds}s each · ${lv.hearts} hearts</span>
      <span class="level-stars">${starText}</span>
    </button>`;
  }).join('');
}

// --- result screen ---
export function renderResult(game) {
  const won = game.status === 'won';
  $('result-title').textContent = won ? 'Chain complete!' : 'Out of hearts';
  const stars = starsFor(game);
  $('result-stars').innerHTML = won
    ? '★'.repeat(stars) + '<span class="dim">' + '★'.repeat(3 - stars) + '</span>'
    : '';
  $('result-score').textContent = String(game.score);
  const solved = game.history.filter((h) => !h.missed).length;
  $('result-links').textContent = game.level.endless
    ? `${solved} links`
    : `${solved} of ${game.level.links}`;
  $('result-streak').textContent = game.bestStreak >= 2 ? `\u{1F525} ×${game.bestStreak}` : String(game.bestStreak);
  $('result-hints').textContent = String(game.hintsUsed);
  $('result-recap').innerHTML = game.history.map((h) => {
    if (h.missed) {
      return `<li class="missed">${h.a} + <b>${h.b}</b> + ${h.c} &mdash; missed</li>`;
    }
    return `<li>${h.a + h.b} &#10003; &middot; ${h.b + h.c} &#10003; <span style="color:#cfc7ae">(+${h.points})</span></li>`;
  }).join('');
  $('btn-next').style.display = (!game.level.endless && !game.level.daily && won) ? '' : 'none';
}
