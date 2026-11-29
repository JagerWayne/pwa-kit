// @file js/main.js - entry point. Loaded by index.html as <script type="module">.
// Owns: startup order only. Load saved state -> cache DOM refs -> first render -> bind events -> start loops.
// Must not: hold logic, query the DOM directly, or define handlers. Keep it short (< 40 lines).
import { loadState } from './state.js';
import { initDom, render } from './dom.js';
import { bindEvents } from './events.js';

function init() {
  const state = loadState();
  initDom();
  render(state);
  bindEvents(state);
  // __START__: start game loop / timers here if the original did so on load (e.g. requestAnimationFrame(loop)).
}

init();   // modules run after the document is parsed, so no DOMContentLoaded wrapper is needed
