// @file js/dom.js - DOM references and rendering.
// Owns: the `els` lookup table (queried once in initDom), render functions that turn state into DOM, small UI helpers
// (show/hide, toast). Reads state; never changes it.
// Must not: add event listeners (events.js) or write storage (state.js).

export const els = {};

/** Query every element once. Keys are camelCase ids; add each id the original code looked up. */
export function initDom() {
  const byId = (id) => document.getElementById(id);
  Object.assign(els, {
    app: byId('app'),
    // __ELEMENTS__: scoreLabel: byId('score-label'), ...
  });
}

/** Draw the whole UI from state. Split into renderX functions per screen/widget as it grows. */
export function render(state) {
  // __RENDER__
}

export const show = (el, on = true) => { if (el) el.hidden = !on; };
