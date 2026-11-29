// @file js/utils.js - pure helper functions.
// Rule: no DOM, no state, no side effects; same input -> same output. Safe to import from any module.
// Domain logic (rules, physics, scoring) goes in its own module (js/game.js, js/audio.js ...), not here.

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
export const formatNumber = (n) => n.toLocaleString();
// __UTILS__
