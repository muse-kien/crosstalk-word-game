// CROSSTALK boot: wires the engine (wire-session.js) to the renderers (stage-render.js),
// keyboard and mouse input, the synthesized desk sounds, and the
// deterministic demo scenes (?shot=<name>&seed=<n>) the maker captures
// the entry's screenshots from.
//
// In normal play the Daily Dispatch is seeded from today's calendar date
// (every player worldwide gets the same five wires, offline). The demo
// scenes instead take an explicit numeric seed, so a scene is bit-for-bit
// repeatable: no unseeded randomness, no wall-clock anywhere in game logic.

import { buildDailyEdition, buildEdition } from './puzzle.js';
import {
  HINTS, advance, clearUnlocked, createGame, currentWire, cycleTile, loadProfile,
  moveCursor, recordEdition, saveProfile, setTile, swapRails, transmit, undo, useHint,
} from './wire-session.js';
import { renderFront, renderPlay, renderPracticeDone, renderProof, renderStats } from './stage-render.js';
import { stageShot } from '../tools/shots.js';

const root = document.getElementById('app');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') ?? 1) || 1;

const view = {
  screen: 'front',
  game: null,
  profile: loadProfile(),
  editionNo: 1,
  dateLabel: '',
  todayISO: '',
  hintOpen: false,
  soundOn: true,
  practice: false,
};

// The Training Wire: wire 1 of one fixed seeded edition (PINE / BARK),
// played under the Desk Coach. It is a teaching tape, not a Dispatch —
// it is never recorded into the press profile.
const PRACTICE_SEED = 1968;

let totalElapsed = 0;
let dateString = '';

function todayString() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function editionNumber(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const jan1 = Math.floor(Date.UTC(2026, 0, 1) / 86400000);
  return Math.max(1, days - jan1 + 1);
}

function newDailyGame() {
  dateString = todayString();
  view.editionNo = editionNumber(dateString);
  view.dateLabel = dateString;
  view.todayISO = dateString;
  view.game = createGame(buildDailyEdition(dateString));
  view.practice = false;
  totalElapsed = 0;
}

function startPractice() {
  const wire = buildEdition(PRACTICE_SEED).wires[0];
  view.game = createGame({ seed: PRACTICE_SEED, wires: [wire] });
  view.practice = true;
  view.dateLabel = 'TRAINING DESK · UNSCORED';
  view.screen = 'play';
  view.hintOpen = false;
  totalElapsed = 0;
  draw();
}

/** Load one date's seeded Dispatch from the Archive and play it. */
function replayDate(iso) {
  dateString = iso;
  view.editionNo = editionNumber(iso);
  view.dateLabel = iso;
  view.game = createGame(buildDailyEdition(iso));
  view.practice = false;
  totalElapsed = 0;
  view.screen = 'play';
  view.hintOpen = false;
  draw();
}

// ---- tiny synthesized desk sounds (Web Audio, no assets) ----
let audioCtx = null;
function tick(freq = 660, ms = 40, gain = 0.05) {
  if (!view.soundOn || shotName) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g).connect(audioCtx.destination);
    osc.start();
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + ms / 1000);
    osc.stop(audioCtx.currentTime + ms / 1000);
  } catch { /* sound is decoration; silence is fine */ }
}

function draw() {
  const renderers = { front: renderFront, play: renderPlay, proof: renderProof, stats: renderStats, 'practice-done': renderPracticeDone };
  root.innerHTML = renderers[view.screen](view);
  const w = view.game ? currentWire(view.game) : null;
  if (status) {
    status.textContent = view.screen === 'play' && w
      ? `Wire ${w.def.number} of 5. Score ${view.game.score}. ${w.lampsUsed} transmits used.`
      : `CROSSTALK, screen ${view.screen}. Score ${view.game?.score ?? 0}.`;
  }
}

function startPlay() {
  if (view.practice || !view.game || view.game.finished) newDailyGame();
  view.practice = false;
  view.screen = 'play';
  view.hintOpen = false;
  draw();
}

function afterTransmit() {
  const w = currentWire(view.game);
  if (w.status === 'cleared') tick(880, 220, 0.08);
  else if (w.status === 'missed') tick(180, 220, 0.08);
  else tick(440, 60, 0.06);
  draw();
}

function nextWire() {
  if (view.practice) {
    // Training ends at the debrief — the edition is never recorded.
    view.screen = 'practice-done';
    draw();
    return;
  }
  if (advance(view.game)) {
    view.hintOpen = false;
    draw();
    return;
  }
  // Screenshot scenes run on a staged demo profile: never let one of them
  // overwrite the player's real saved profile.
  if (!shotName) recordEdition(view.profile, view.game, dateString || '2026-12-02', totalElapsed);
  view.screen = 'proof';
  draw();
}

const actions = {
  front: () => { view.screen = 'front'; draw(); },
  stats: () => { view.screen = 'stats'; draw(); },
  play: startPlay,
  practice: startPractice,
  sound: () => { view.soundOn = !view.soundOn; draw(); },
  tile: (el, ev) => {
    const i = Number(el.dataset.index);
    const rect = el.getBoundingClientRect();
    const rel = (ev.clientY - rect.top) / rect.height;
    const cur = currentWire(view.game).assignment[i];
    // Top edge sends a tile to the Ink rail, bottom edge to Vermilion —
    // and clicking the edge of the rail a tile already rides returns it
    // to the tape. The middle cycles.
    if (rel < 0.35) setTile(view.game, i, cur === 'A' ? null : 'A');
    else if (rel > 0.65) setTile(view.game, i, cur === 'B' ? null : 'B');
    else cycleTile(view.game, i);
    tick(660, 35);
    draw();
  },
  eject: () => {
    const w = currentWire(view.game);
    setTile(view.game, w.cursor, 'X');
    tick(520, 35);
    draw();
  },
  copy: () => {
    const pre = root.querySelector('.slip pre');
    if (pre) { try { navigator.clipboard?.writeText(pre.textContent); } catch { /* clipboard is a bonus */ } }
    tick(740, 60);
  },
  undo: () => { undo(view.game); draw(); },
  swap: () => { swapRails(view.game); tick(520, 35); draw(); },
  clear: () => { clearUnlocked(view.game); draw(); },
  hints: () => { view.hintOpen = !view.hintOpen; draw(); },
  hint: (el) => { if (useHint(view.game, el.dataset.hint)) tick(740, 60); view.hintOpen = false; draw(); },
  transmit: () => { if (transmit(view.game)) afterTransmit(); },
  next: nextWire,
  replay: (el) => { if (el.dataset.date) replayDate(el.dataset.date); },
};

root.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el, ev);
});

document.addEventListener('keydown', (ev) => {
  // Browser shortcuts (reload, save, view-source…) are never game input.
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (view.screen !== 'play') {
    if (ev.key === 'Enter' && !ev.repeat && (view.screen === 'front' || view.screen === 'practice-done')) startPlay();
    return;
  }
  const game = view.game;
  const w = currentWire(game);
  const key = ev.key;
  if (w.status !== 'playing') {
    // A held Enter must not blow past the result banner on auto-repeat.
    if (key === 'Enter' && !ev.repeat) nextWire();
    return;
  }
  let handled = true;
  if (key === 'ArrowLeft') moveCursor(game, -1);
  else if (key === 'ArrowRight') moveCursor(game, 1);
  else if (key === 'ArrowUp' || key === 'w' || key === 'W') { setTile(game, w.cursor, 'A'); tick(660, 35); }
  else if (key === 'ArrowDown' || key === 's' || key === 'S') { setTile(game, w.cursor, 'B'); tick(520, 35); }
  else if (key === ' ') cycleTile(game, w.cursor);
  else if (key === 'x' || key === 'X') setTile(game, w.cursor, 'X');
  else if (key === 'Backspace') setTile(game, w.cursor, null);
  else if (key === 'Enter') { if (!ev.repeat && transmit(game)) { afterTransmit(); return; } }
  else if (key === 'Tab') swapRails(game);
  else if (key === 'u' || key === 'U') undo(game);
  else if (key === 'r' || key === 'R') clearUnlocked(game);
  else if (key === 'h' || key === 'H') view.hintOpen = !view.hintOpen;
  else if (view.hintOpen && ['1', '2', '3'].includes(key)) {
    if (useHint(game, HINTS[Number(key) - 1].id)) tick(740, 60);
    view.hintOpen = false;
  }
  else handled = false;
  if (handled) { ev.preventDefault(); draw(); }
});

// Desk clock: drives the pace timer only, never puzzle logic. It accrues
// real elapsed seconds from timestamps, so a throttled or hidden tab can
// neither pause the clock nor stretch it. The anchor advances only by the
// whole seconds actually credited, so interval jitter and throttled
// wakes cannot silently discard sub-second remainders.
let lastTickAt = Date.now();
setInterval(() => {
  const w = currentWire(view.game);
  if (shotName || view.screen !== 'play' || !w || w.status !== 'playing') {
    lastTickAt = Date.now();
    return;
  }
  const whole = Math.floor((Date.now() - lastTickAt) / 1000);
  if (whole <= 0) return;
  lastTickAt += whole * 1000;
  const delta = Math.min(3600, whole);
  w.elapsed += delta;
  totalElapsed += delta;
  const el = root.querySelector('.timer');
  if (el) {
    el.textContent = `⏱ ${String(Math.floor(w.elapsed / 60)).padStart(2, '0')}:${String(w.elapsed % 60).padStart(2, '0')} / PAR ${w.def.parSeconds}s`;
  }
}, 1000);

// ---- boot ----
if (shotName) {
  const staged = stageShot(shotName, shotSeed);
  view.screen = staged.screen;
  view.practice = staged.practice ?? false;
  view.game = staged.game;
  view.profile = staged.profile;
  view.editionNo = staged.editionNo;
  view.dateLabel = staged.dateLabel;
  view.todayISO = staged.todayISO || '2026-12-02';
  draw();
  window.__shotReady = true;
} else {
  newDailyGame();
  saveProfile(view.profile);
  draw();
}
