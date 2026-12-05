// input.js — how a player's hands reach the engine.
//
// Three ways to trace a word, one engine path underneath: drag
// across tiles and release to play, click tiles one by one and
// press Enter (or the Play button), or simply type the word —
// typing searches the board for a path spelling what was typed.
// Escape or a right-click clears; H asks for a hint; P pauses.

import { clearSelection, selectCell, selectionWord } from "./engine.js";
import { findPathForWord } from "./letters.js";

// attachInput wires pointer and keyboard events to the board.
// `hooks` supplies the live state and the callbacks main.js owns:
// onPathChanged, onSubmit, onHint, onPauseToggle, onClear.
export function attachInput(boardEl, hooks) {
  let dragging = false;
  let dragMoved = false;
  let typed = "";

  function tileIndexFromEvent(event) {
    const cell = event.target.closest(".tile");
    return cell ? Number(cell.dataset.index) : -1;
  }

  function syncTyped() {
    typed = selectionWord(hooks.state());
  }

  boardEl.addEventListener("pointerdown", (event) => {
    if (event.button === 2) return; // right-click clears, below
    const index = tileIndexFromEvent(event);
    if (index < 0) return;
    dragging = true;
    dragMoved = false;
    boardEl.setPointerCapture(event.pointerId);
    if (selectCell(hooks.state(), index)) {
      syncTyped();
      hooks.onPathChanged();
    }
    event.preventDefault();
  });

  boardEl.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const el = document.elementFromPoint(event.clientX, event.clientY);
    const cell = el && el.closest ? el.closest(".tile") : null;
    if (!cell) return;
    const index = Number(cell.dataset.index);
    const state = hooks.state();
    if (state.path[state.path.length - 1] !== index && selectCell(state, index)) {
      dragMoved = true;
      syncTyped();
      hooks.onPathChanged();
    }
  });

  boardEl.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    const state = hooks.state();
    // A real drag (moved across tiles) plays on release; a plain
    // click keeps the path so click-by-click players can build it.
    if (dragMoved && state.path.length >= 3) {
      typed = "";
      hooks.onSubmit();
    }
  });

  boardEl.addEventListener("pointercancel", () => {
    dragging = false;
  });

  boardEl.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    typed = "";
    clearSelection(hooks.state());
    hooks.onPathChanged();
  });

  document.addEventListener("keydown", (event) => {
    const state = hooks.state();
    if (!state || state.status !== "playing") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (key === "Enter") {
      typed = "";
      hooks.onSubmit();
    } else if (key === "Escape") {
      typed = "";
      clearSelection(state);
      hooks.onPathChanged();
    } else if (key === "Backspace") {
      typed = typed.slice(0, -1);
      applyTyped(state);
      hooks.onPathChanged();
    } else if (key === "?" || key.toLowerCase() === "h") {
      hooks.onHint();
    } else if (key.toLowerCase() === "p") {
      hooks.onPauseToggle();
    } else if (/^[a-zA-Z]$/.test(key)) {
      const candidate = typed + key.toLowerCase();
      const letters = state.tiles.map((t) => t.letter);
      const path = findPathForWord(letters, state.size, candidate);
      if (path) {
        typed = candidate;
        state.path = path;
        hooks.onPathChanged();
      } else {
        hooks.onTypedMiss(candidate);
      }
    }
  });

  // applyTyped rebuilds the path after a backspace: the longest
  // typed prefix the board can still spell wins.
  function applyTyped(state) {
    const letters = state.tiles.map((t) => t.letter);
    while (typed.length) {
      const path = findPathForWord(letters, state.size, typed);
      if (path) {
        state.path = path;
        return;
      }
      typed = typed.slice(0, -1);
    }
    clearSelection(state);
  }

  // resetTyped forgets the keyboard buffer when a drag or a submit
  // takes over, so the two input styles never fight.
  return {
    resetTyped() {
      typed = "";
    },
  };
}
