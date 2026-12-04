// CROSSTALK rendering, split by screen — one clear job per file:
//
//   render-front.js  the Front Page (start + how-to-play) and the masthead
//   render-play.js   the Teletype Stage: the column-locked loom, the rail
//                    end-readouts, the telemetry strip and the keycap strip
//   render-proof.js  the word-first Edition Proof Sheet + Training debrief
//   render-stats.js  the Press Credentials dossier
//
// Every screen is built from the engine state in wire-session.js, so what a
// screenshot shows is exactly what a player sees. This module only
// re-exports the four screens' renderers for main.js and the tests.

export { fmtNum, masthead, renderFront } from './render-front.js';
export { coachStep, contextLine, lampsHtml, railReadout, renderPlay, transmitBlocker } from './render-play.js';
export { peakCombo, renderPracticeDone, renderProof } from './render-proof.js';
export { renderStats } from './render-stats.js';
