// Screenshot scenes for CROSSTALK, behind ?shot=<name>&seed=<n>.
//
// Each scene drives the real engine (wire-session.js) forward with the seeded
// edition for that seed — no staged artwork, no fake state. Three of
// the four dossier frames tell one run of one edition (seed 3) from
// mid-solve to proof sheet; the third frame is the Front Page itself,
// so the rules and controls the brief asks screenshots to carry are
// in the dossier, not just in the app:
//
//   play   — Wire 2 at 8/10 along a genuine ALT-WIRE split (BREAM/STEAD
//            on a BREAD/STEAM tape), after one near-miss Transmit;
//   solved — the same wire one move later: ALT split completed and
//            transmitted, its result identical to the proof run's;
//   front  — the Front Page: masthead, the WIND/RAIN worked example,
//            HOW TO PLAY and the controls;
//   proof  — the whole Dispatch played through (stageProof below).
//
// v7 adds two more scenes, staged exactly the same way (the real
// engine driven to a real state, nothing drawn by hand):
//
//   wire4    — Wire 4 of the same seed-3 run, mid-play after one
//              genuine near-miss: the rogue static letter sits in the
//              Static Clip and the canonical split is sorted except
//              its last two rail tiles, so the game's second mechanic
//              is visible in a frame of its own;
//   training — the Training Wire (wire 1 of edition 1968, the same
//              fixed tape main.js's practice mode uses) with every
//              tile sorted and the Desk Coach on its TRANSMIT step;
//   training2 — the same Training Wire mid-sort (6 of 8 placed), the
//              Desk Coach on its KEEP SORTING step.
//
// Wires 1–3 of the play/solved scenes follow the exact plan
// stageProof uses (same transmits, same elapsed stamps), so every score
// a frame shows is the score the proof sheet later prints for it.

import { buildEdition, evaluateSplit } from '../src/puzzle.js';
import { advance, createGame, setTile, transmit } from '../src/wire-session.js';
import { emptyProfile } from '../src/wire-session.js';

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
  return altAssignments(wireDef)[0] ?? null;
}

/** Every solved ALT-WIRE split of a tape, in search order. */
function altAssignments(wireDef) {
  const tiles = wireDef.tiles;
  const movable = tiles.map((t, i) => (t.rail === 'X' ? -1 : i)).filter((i) => i >= 0);
  const total = movable.length;
  const found = [];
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
    if (fb.solved && fb.altWire) found.push(assignment);
  }
  return found;
}

/** One genuine near-miss Transmit, then the split cleared back to the tape. */
function failOnce(game) {
  const w = game.wire;
  setAssignment(game, failingAssignment(w.def));
  transmit(game);
  for (let i = 0; i < w.assignment.length; i += 1) {
    if (!w.pinned[i]) setTile(game, i, null);
  }
  w.assignment = w.assignment.map(() => null);
}

function playWire(game, { transmits = 1, elapsed = 40, alt = false } = {}) {
  const w = game.wire;
  if (transmits > 1) failOnce(game);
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

// The dossier scenes stage one seeded exhibition edition (seed 3) —
// NOT a real day's Daily Dispatch — so the banner says exactly that
// and names no date. (The demo profile is a fictional career; the
// archive anchor date below only steers the stats screen's window,
// and its 2026-12-02 filing is why stageProof must not re-record the
// exhibition's score into it.)
const SHOT_META = { editionNo: 42, dateLabel: 'SEEDED EXHIBITION', todayISO: '2026-12-02' };

/**
 * Drive Wire 2 of the edition to 8/10 along its ALT-WIRE split: one
 * genuine near-miss Transmit first (so the Transmission Log, zone bar
 * and sync gauge all show real feedback), then every Ink tile of the
 * alt split placed and all but the last two Vermilion tiles — the Ink
 * rail already reads as a complete word, two ivory tiles still ride
 * the tape side by side. Returns the alt assignment used.
 */
function stageWire2Alt(game) {
  playWire(game, { transmits: 1, elapsed: 38 }); // Wire 1, as the proof run plays it
  advance(game);
  const w = game.wire;
  failOnce(game);
  // Prefer the alt split whose two unplaced Vermilion tiles sit side by
  // side at the tape's end — the cover's "one move from done" pull is
  // clearest when the last two ivory tiles touch. (Identical letters
  // make several alt splits spell the same pair; the played words, and
  // so the solved frame's result, are the same either way.)
  const bTilesOf = (alt) => w.def.tiles.map((t, i) => (alt[i] === 'B' ? i : -1)).filter((i) => i >= 0);
  const alts = altAssignments(w.def);
  const alt = alts.find((a) => {
    const b = bTilesOf(a);
    return b[b.length - 1] - b[b.length - 2] === 1;
  }) ?? alts[0];
  const bTiles = bTilesOf(alt);
  const leave = new Set(bTiles.slice(-2));
  alt.forEach((rail, i) => { if (!leave.has(i)) setTile(game, i, rail); });
  w.cursor = Math.min(...leave);
  w.elapsed = 41;
  return alt;
}

/** Cover scene: Wire 2 at 8/10 along the ALT split, Ink rail complete. */
export function stagePlay(seed) {
  const game = createGame(buildEdition(seed));
  stageWire2Alt(game);
  return { screen: 'play', game, profile: demoProfile(), ...SHOT_META };
}

/** Solved scene: the cover's wire finished — same split, transmitted. */
export function stageSolved(seed) {
  const game = createGame(buildEdition(seed));
  const alt = stageWire2Alt(game);
  const w = game.wire;
  alt.forEach((rail, i) => setTile(game, i, rail));
  w.elapsed = 52; // the proof run's stamp for this wire, so the result matches it
  transmit(game);
  return { screen: 'play', game, profile: demoProfile(), ...SHOT_META };
}

/**
 * Wire 4 scene: wires 1–3 played exactly as the proof run plays them,
 * then Wire 4 itself caught mid-play — one genuine near-miss Transmit
 * in the log, the rogue static letter clipped into the Static Clip,
 * and the canonical split sorted except its last two rail tiles. The
 * proof run later clears this same wire in 2 transmits at 71s, so a
 * 58s mid-play clock and one spent lamp agree with the proof sheet.
 */
export function stageWire4(seed) {
  const game = createGame(buildEdition(seed));
  const plan = [
    { transmits: 1, elapsed: 38 },
    { transmits: 2, elapsed: 52, alt: true },
    { transmits: 1, elapsed: 64, alt: true },
  ];
  plan.forEach((step) => { playWire(game, step); advance(game); });
  const w = game.wire;
  failOnce(game);
  const canon = canonicalAssignment(w.def);
  const movable = w.def.tiles.map((t, i) => (t.rail === 'X' ? -1 : i)).filter((i) => i >= 0);
  const leave = new Set(movable.slice(-2));
  canon.forEach((rail, i) => { if (!leave.has(i)) setTile(game, i, rail); });
  w.cursor = Math.min(...leave);
  w.elapsed = 58;
  return { screen: 'play', game, profile: demoProfile(), ...SHOT_META };
}

// The Training Wire is wire 1 of one fixed seeded edition (1968) —
// the same tape main.js's practice mode builds — played unscored
// under the Desk Coach. These scenes rebuild that exact game and sort
// its tape with the engine's own moves; the `practice` flag in the
// returned view is what makes the renderer show the coach panel.
const TRAINING_SEED = 1968;
const TRAINING_META = { editionNo: 42, dateLabel: 'TRAINING DESK · UNSCORED', todayISO: '2026-12-02' };

function trainingGame() {
  const wire = buildEdition(TRAINING_SEED).wires[0];
  return createGame({ seed: TRAINING_SEED, wires: [wire] });
}

/** Training scene, sorted tape: the coach on its TRANSMIT step. */
export function stageTraining() {
  const game = trainingGame();
  const w = game.wire;
  canonicalAssignment(w.def).forEach((rail, i) => setTile(game, i, rail));
  w.elapsed = 33;
  return { screen: 'play', game, profile: demoProfile(), practice: true, ...TRAINING_META };
}

/** Training scene, mid-sort: 6 of 8 tiles placed, coach on KEEP SORTING. */
export function stageTrainingMid() {
  const game = trainingGame();
  const w = game.wire;
  const canon = canonicalAssignment(w.def);
  let placed = 0;
  canon.forEach((rail, i) => { if (placed < 6) { setTile(game, i, rail); placed += 1; } });
  w.cursor = canon.findIndex((rail, i) => w.assignment[i] === null);
  w.elapsed = 18;
  return { screen: 'play', game, profile: demoProfile(), practice: true, ...TRAINING_META };
}

/** Front scene: the Front Page itself — masthead, worked example, HOW TO PLAY. */
export function stageFront(seed) {
  const game = createGame(buildEdition(seed));
  return { screen: 'front', game, profile: demoProfile(), ...SHOT_META };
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
  if (name === 'solved') return stageSolved(seed);
  if (name === 'wire4') return stageWire4(seed);
  if (name === 'training') return stageTraining();
  if (name === 'training2') return stageTrainingMid();
  if (name === 'front') return stageFront(seed);
  if (name === 'proof') return stageProof(seed);
  if (name === 'stats') {
    const game = createGame(buildEdition(seed));
    return { screen: 'stats', game, profile: demoProfile(), ...SHOT_META };
  }
  const game = createGame(buildEdition(seed));
  return { screen: 'front', game, profile: demoProfile(), ...SHOT_META };
}
