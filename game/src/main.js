// CROSSTALK boot: wires the engine (game.js) to the renderer (render.js),
// keyboard and mouse input, the synthesized desk sounds, and the
// deterministic screenshot scenes (?shot=<name>&seed=<n>).
//
// In normal play the Daily Dispatch is seeded from today's calendar date
// (every player worldwide gets the same five wires, offline). Screenshot
// scenes instead take an explicit numeric seed, so a scene is bit-for-bit
// repeatable: no unseeded randomness, no wall-clock anywhere in game logic.

import { buildDailyEdition } from './puzzle.js';
import {
  advance, clearUnlocked, createGame, currentWire, cycleTile, loadProfile,
  moveCursor, recordEdition, saveProfile, setTile, swapRails, transmit, undo, useHint,
} from './game.js';
import { renderFront, renderPlay, renderProof, renderStats } from './render.js';
import { stageShot } from './shots.js';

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
  hintOpen: false,
  soundOn: true,
};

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
  view.game = createGame(buildDailyEdition(dateString));
  totalElapsed = 0;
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
  const renderers = { front: renderFront, play: renderPlay, proof: renderProof, stats: renderStats };
  root.innerHTML = renderers[view.screen](view);
  const w = view.game ? currentWire(view.game) : null;
  if (status) {
    status.textContent = view.screen === 'play' && w
      ? `Wire ${w.def.number} of 5. Score ${view.game.score}. ${w.lampsUsed} transmits used.`
      : `CROSSTALK, screen ${view.screen}. Score ${view.game?.score ?? 0}.`;
  }
}

function startPlay() {
  if (!view.game || view.game.finished) newDailyGame();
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
  if (advance(view.game)) {
    view.hintOpen = false;
    draw();
    return;
  }
  recordEdition(view.profile, view.game, dateString || '2026-12-02', totalElapsed);
  view.screen = 'proof';
  draw();
}

const actions = {
  front: () => { view.screen = 'front'; draw(); },
  stats: () => { view.screen = 'stats'; draw(); },
  play: startPlay,
  sound: () => { view.soundOn = !view.soundOn; draw(); },
  tile: (el, ev) => {
    const i = Number(el.dataset.index);
    const rect = el.getBoundingClientRect();
    const rel = (ev.clientY - rect.top) / rect.height;
    if (rel < 0.35) setTile(view.game, i, 'A');
    else if (rel > 0.65) setTile(view.game, i, 'B');
    else cycleTile(view.game, i);
    tick(660, 35);
    draw();
  },
  undo: () => { undo(view.game); draw(); },
  swap: () => { swapRails(view.game); tick(520, 35); draw(); },
  clear: () => { clearUnlocked(view.game); draw(); },
  hints: () => { view.hintOpen = !view.hintOpen; draw(); },
  hint: (el) => { if (useHint(view.game, el.dataset.hint)) tick(740, 60); view.hintOpen = false; draw(); },
  transmit: () => { if (transmit(view.game)) afterTransmit(); },
  next: nextWire,
};

root.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el, ev);
});

document.addEventListener('keydown', (ev) => {
  if (view.screen !== 'play') {
    if (ev.key === 'Enter' && view.screen === 'front') startPlay();
    return;
  }
  const game = view.game;
  const w = currentWire(game);
  const key = ev.key;
  if (w.status !== 'playing') {
    if (key === 'Enter') nextWire();
    return;
  }
  let handled = true;
  if (key === 'ArrowLeft') moveCursor(game, -1);
  else if (key === 'ArrowRight') moveCursor(game, 1);
  else if (key === 'ArrowUp' || key === 'w' || key === 'W') { setTile(game, w.cursor, 'A'); tick(660, 35); }
  else if (key === 'ArrowDown' || key === 's' || key === 'S') { setTile(game, w.cursor, 'B'); tick(520, 35); }
  else if (key === ' ') cycleTile(game, w.cursor);
  else if (key === 'x' || key === 'X' || key === 'Backspace') setTile(game, w.cursor, 'X');
  else if (key === 'Enter') { if (transmit(game)) { afterTransmit(); return; } }
  else if (key === 'Tab') swapRails(game);
  else if (key === 'u' || key === 'U') undo(game);
  else if (key === 'r' || key === 'R') clearUnlocked(game);
  else if (key === 'h' || key === 'H') view.hintOpen = !view.hintOpen;
  else handled = false;
  if (handled) { ev.preventDefault(); draw(); }
});

// One-second desk clock: drives the pace timer only, never puzzle logic.
setInterval(() => {
  if (shotName || view.screen !== 'play') return;
  const w = currentWire(view.game);
  if (!w || w.status !== 'playing') return;
  w.elapsed += 1;
  totalElapsed += 1;
  const el = root.querySelector('.timer');
  if (el) {
    el.textContent = `⏱ ${String(Math.floor(w.elapsed / 60)).padStart(2, '0')}:${String(w.elapsed % 60).padStart(2, '0')} / PAR ${w.def.parSeconds}s`;
  }
}, 1000);

// ---- boot ----
if (shotName) {
  const staged = stageShot(shotName, shotSeed);
  view.screen = staged.screen;
  view.game = staged.game;
  view.profile = staged.profile;
  view.editionNo = staged.editionNo;
  view.dateLabel = staged.dateLabel;
  draw();
  window.__shotReady = true;
} else {
  newDailyGame();
  saveProfile(view.profile);
  draw();
}
