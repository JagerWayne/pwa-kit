// @file js/state.js - application state, constants and persistence.
// Owns: CONSTANTS, the single mutable `state` object, load/save/reset, storage keys, save migration.
// Must not: touch the DOM or import dom.js/events.js (data flows one way: events -> state -> dom).
// Storage: GitHub Pages apps share the *.github.io origin, so prefix every key and never call localStorage.clear().

export const STORAGE_PREFIX = '__PREFIX__';                 // e.g. 'my-game-' (from the repo name)
export const SAVE_KEY = STORAGE_PREFIX + 'save';
export const SAVE_KEYS = [SAVE_KEY];                         // every key this app writes, in one place

// __CONSTANTS__: values that never change at runtime, moved from the original

export const DEFAULT_STATE = Object.freeze({
  // __DEFAULTS__: the original initial values
});

export const state = structuredClone(DEFAULT_STATE);

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) Object.assign(state, JSON.parse(raw));          // __MIGRATE__: upgrade older save formats here
  } catch { /* private mode or corrupt save: keep defaults */ }
  return state;
}

export function saveState() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
}

export function resetState() {
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, structuredClone(DEFAULT_STATE));
  try { SAVE_KEYS.forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
}
