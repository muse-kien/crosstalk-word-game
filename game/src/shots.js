// Screenshot scenes for CROSSTALK, behind ?shot=<name>&seed=<n>.
//
// Each scene drives the real engine (game.js) forward with the seeded
// edition for that seed — no staged artwork, no fake state: the play
// scene really transmits a near-miss first so the Transmission Log, the
// zone bar and the sync gauge all show genuine feedback, and the proof
// scene really plays all five wires (Wires 2–3 through a brute-forced
// ALT-WIRE split when the tape admits one). Same seed, same scenes.

import { buildEdition, evaluateSplit } from './puzzle.js';
import { advance, createGame, setTile, transmit } from './game.js';
import { emptyProfile } from './game.js';

function setAssignment(game, assignment) {
  const w = game.wire;
  for (let i = 0; i < assignment.length; i += 1) {
    if (assignment[i]) setTile(game, i, assignment[i]);
  }
}

function canonicalAssignment(wireDef) {
  return wireDef.tiles.map((t) => t.rail);
}

/** An assignment that fails: swap the rails of the first A/B tile pair. */
function failingAssignment(wireDef) {
  const base = canonicalAssignment(wireDef);
  for (let i = 0; i < base.length; i += 1) {
    for (let j = i + 1; j < base.length; j += 1) {
      if (base[i] === 'X' || base[j] === 'X' || base[i] === base[j]) continue;
      const trial = base.slice();
      trial[i] = base[j];
      trial[j] = base[i];
      if (!evaluateSplit(wireDef, trial).solved) return trial;
    }
  }
  return base;
}

/** Search every count-correct split for a solved ALT-WIRE (non-canonical) one. */
function altAssignment(wireDef) {
  const tiles = wireDef.tiles;
  const movable = tiles.map((t, i) => (t.rail === 'X' ? -1 : i)).filter((i) => i >= 0);
  const total = movable.length;
  for (let mask = 0; mask < (1 << total); mask += 1) {
    const assignment = tiles.map((t) => (t.rail === 'X' ? 'X' : null));
    let aCount = 0;
    movable.forEach((tileIndex, k) => {
      const rail = (mask >> k) & 1 ? 'B' : 'A';
      assignment[tileIndex] = rail;
      if (rail === 'A') aCount += 1;
    });
    if (aCount !== wireDef.lenA && aCount !== wireDef.lenB) continue;
    const fb = evaluateSplit(wireDef, assignment);
    if (fb.solved && fb.altWire) return assignment;
  }
  return null;
}

function playWire(game, { transmits = 1, elapsed = 40, alt = false } = {}) {
  const w = game.wire;
  if (transmits > 1) {
    setAssignment(game, failingAssignment(w.def));
    transmit(game);
    // Clear the failed split back to the tape before the solving split.
    for (let i = 0; i < w.assignment.length; i += 1) {
      if (!w.pinned[i]) setTile(game, i, null);
    }
    w.assignment = w.assignment.map(() => null);
  }
  const solving = (alt && altAssignment(w.def)) || canonicalAssignment(w.def);
  setAssignment(game, solving);
  w.elapsed = elapsed;
  transmit(game);
}

/**
 * A believable career profile for the masthead chrome and stats scene.
 * Every number is one the engine itself could produce: xp always equals
 * lifetimeScore, the archive sums to wiresCleared, the transmit
 * distribution sums to wiresPlayed with wiresCleared solves, and the
 * streaks match the archive's tail (a 2/5 day on 2026-11-25 breaks the
 * run; the current 7-day streak completes on 2026-12-02 and earns the
 * Press Pass it holds).
 */
export function demoProfile() {
  const p = emptyProfile();
  p.editions = 14;
  p.wiresPlayed = 70;
  p.wiresCleared = 60;
  p.xp = 24650;
  p.lifetimeScore = 24650;
  p.streak = 7;
  p.hotStreak = 2;
  p.bestHotStreak = 4;
  p.pressPasses = 1;
  p.altWires = 6;
  p.transmitDist = [26, 17, 10, 7, 10];
  p.achievements = {
    'first-wire': '2026-11-19', 'full-press': '2026-11-19', 'first-strike': '2026-11-19',
    'triple-clear': '2026-11-19', 'noise-canceller': '2026-11-19',
    'alt-genius': '2026-11-26', 'decoy-dodger': '2026-11-30',
    weekly: '2026-12-02',
  };
  const days = ['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24',
    '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30',
    '2026-12-01', '2026-12-02'];
  const cleared = [5, 5, 5, 5, 3, 4, 2, 4, 5, 3, 5, 4, 5, 5];
  days.forEach((d, i) => { p.archive[d] = cleared[i]; });
  p.lastPlayed = '2026-12-02';
  return p;
}

const SHOT_META = { editionNo: 42, dateLabel: 'DEC 02 · DAILY EDITION', todayISO: '2026-12-02' };
// The play and front scenes stage the NEXT morning: the Dec 02 edition is
// filed (it is the proof scene, and the demo profile already contains
// it), and the player is mid-Wire-2 of the Dec 03 Dispatch — so no two
// screenshots ever show different puzzles under one issue/date label.
const PLAY_META = { editionNo: 43, dateLabel: 'DEC 03 · DAILY EDITION', todayISO: '2026-12-03' };

/** Cover scene: Wire 2 mid-play after one near-miss Transmit. */
export function stagePlay(seed) {
  const game = createGame(buildEdition(seed));
  playWire(game, { transmits: 1, elapsed: 38 });
  advance(game);
  // Wire 2: one genuine near-miss Transmit, then a partial re-split with
  // seven tiles placed and the last three still riding the tape.
  const w = game.wire;
  setAssignment(game, failingAssignment(w.def));
  transmit(game);
  const canon = canonicalAssignment(w.def);
  w.assignment = canon.map((rail, i) => (i >= canon.length - 3 ? null : rail));
  w.cursor = canon.length - 3;
  w.elapsed = 41;
  game.score = game.results[0]?.points ?? game.score;
  return { screen: 'play', game, profile: demoProfile(), ...PLAY_META };
}

/** Proof scene: the whole Dispatch played through, Alt-Wire tried on Wires 2–3. */
export function stageProof(seed) {
  const game = createGame(buildEdition(seed));
  const plan = [
    { transmits: 1, elapsed: 38 },
    { transmits: 2, elapsed: 52, alt: true },
    { transmits: 1, elapsed: 64, alt: true },
    { transmits: 2, elapsed: 71 },
    { transmits: 1, elapsed: 96 },
  ];
  plan.forEach((step, i) => {
    playWire(game, step);
    if (i < plan.length - 1) advance(game);
    else game.finished = true;
  });
  // The demo profile already contains this edition (its archive files
  // 2026-12-02 at 5/5 and its XP total includes the 3,025 pts), exactly as
  // a real proof screen shows the profile after recordEdition ran — so
  // the score is NOT added a second time here.
  return { screen: 'proof', game, profile: demoProfile(), ...SHOT_META };
}

/** Stage the named scene; unknown names fall back to the Front Page. */
export function stageShot(name, seed) {
  if (name === 'play') return stagePlay(seed);
  if (name === 'proof') return stageProof(seed);
  if (name === 'stats') {
    const game = createGame(buildEdition(seed));
    return { screen: 'stats', game, profile: demoProfile(), ...SHOT_META };
  }
  const game = createGame(buildEdition(seed));
  return { screen: 'front', game, profile: demoProfile(), ...PLAY_META };
}
