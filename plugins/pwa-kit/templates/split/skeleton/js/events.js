// @file js/events.js - every event listener and user-interaction handler.
// Owns: bindEvents() - replaces all inline on*= attributes, keyboard/touch/pointer input, resize, visibilitychange.
// Pattern: handler -> change state (state.js) -> saveState() if persistent -> render() (dom.js).
// Must not: build markup or hold game rules (put rules in a domain module, e.g. js/game.js).
import { saveState } from './state.js';
import { els, render } from './dom.js';

export function bindEvents(state) {
  // __HANDLERS__: one line per former inline handler, e.g.
  // els.startBtn.addEventListener('click', () => { state.running = true; saveState(); render(state); });
  // Event delegation for repeated items: els.list.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); ... });
}
