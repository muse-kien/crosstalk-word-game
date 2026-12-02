// The CROSSTALK play-state engine: one Daily Dispatch of five wires,
// tile assignment, the Static Clip, Ink hints, TRANSMIT resolution and the
// persistent press profile (streaks, league XP, achievements, archive).
//
// The engine is UI-free: render.js draws whatever this state says, and
// main.js feeds it keyboard and mouse events. Assignment is an array with
// one entry per tape tile: 'A' (Ink rail), 'B' (Vermilion rail), 'X'
// (Static Clip) or null (still on the tape). Pinned tiles were locked by
// an Ink hint and carry a brass rivet; they cannot be toggled.

import { evaluateSplit } from './puzzle.js';
import { LAMPS_PER_WIRE, leagueFor, scoreWire } from './scoring.js';

export const INK_PER_EDITION = 3;

export function createGame(edition) {
  const game = {
    edition,
    wireIndex: 0,
    score: 0,
    ink: INK_PER_EDITION,
    combo: 0,
    results: [],
    finished: false,
    wire: null,
  };
  startWire(game, 0);
  return game;
}

export function startWire(game, index) {
  const wire = game.edition.wires[index];
  game.wireIndex = index;
  game.wire = {
    def: wire,
    assignment: wire.tiles.map(() => null),
    pinned: wire.tiles.map(() => false),
    cursor: 0,
    lampsUsed: 0,
    inkUsed: 0,
    log: [],
    lastFeedback: null,
    status: 'playing',
    elapsed: 0,
    history: [],
    sawDecoy: false,
  };
}

export function currentWire(game) {
  return game.wire;
}

function snapshot(game) {
  game.wire.history.push(game.wire.assignment.slice());
  if (game.wire.history.length > 60) game.wire.history.shift();
}

/** Cycle one tile: tape -> Ink rail -> Vermilion rail -> tape. */
export function cycleTile(game, index) {
  const w = game.wire;
  if (w.status !== 'playing' || w.pinned[index]) return;
  snapshot(game);
  const cur = w.assignment[index];
  w.assignment[index] = cur === null ? 'A' : cur === 'A' ? 'B' : cur === 'B' && w.def.hasStatic ? 'X' : null;
  if (cur === 'X') w.assignment[index] = null;
  w.cursor = index;
}

/** Send one tile straight to a rail ('A', 'B', 'X') or back to the tape (null). */
export function setTile(game, index, rail) {
  const w = game.wire;
  if (w.status !== 'playing' || w.pinned[index]) return;
  if (rail === 'X' && !w.def.hasStatic) return;
  snapshot(game);
  w.assignment[index] = rail;
  w.cursor = index;
}

export function moveCursor(game, delta) {
  const w = game.wire;
  w.cursor = Math.max(0, Math.min(w.def.tiles.length - 1, w.cursor + delta));
}

export function undo(game) {
  const w = game.wire;
  const prev = w.history.pop();
  if (prev) w.assignment = prev;
}

/** Swap every tile between the two rails (the rails are interchangeable). */
export function swapRails(game) {
  const w = game.wire;
  if (w.status !== 'playing') return;
  snapshot(game);
  w.assignment = w.assignment.map((a) => (a === 'A' ? 'B' : a === 'B' ? 'A' : a));
}

/** Send every unpinned tile back to the tape. */
export function clearUnlocked(game) {
  const w = game.wire;
  if (w.status !== 'playing') return;
  snapshot(game);
  w.assignment = w.assignment.map((a, i) => (w.pinned[i] ? a : null));
}

export function railCounts(game) {
  const w = game.wire;
  let a = 0;
  let b = 0;
  let x = 0;
  let free = 0;
  for (const v of w.assignment) {
    if (v === 'A') a += 1;
    else if (v === 'B') b += 1;
    else if (v === 'X') x += 1;
    else free += 1;
  }
  return { a, b, x, free };
}

/** TRANSMIT is armed only when the tape is empty and the rail counts fit. */
export function canTransmit(game) {
  const w = game.wire;
  if (w.status !== 'playing') return false;
  const { a, b, x, free } = railCounts(game);
  if (free > 0) return false;
  const countsFit = (a === w.def.lenA && b === w.def.lenB) || (a === w.def.lenB && b === w.def.lenA);
  if (!countsFit) return false;
  return !w.def.hasStatic || x === 1;
}

const HINT_COSTS = { pin: 1, heads: 1, line: 2 };
export const HINTS = [
  { id: 'pin', name: 'Pin Anchor', cost: 1, blurb: 'Lock one crossed letter onto its true rail (brass rivet).' },
  { id: 'heads', name: 'Set Rail Heads', cost: 1, blurb: 'Lock the opening letter of both rails.' },
  { id: 'line', name: 'Clear Line', cost: 2, blurb: 'Eject the static letter, or lock every tile in one crossed zone.' },
];

/** Spend Ink on a hint. Returns false when the hint cannot apply. */
export function useHint(game, hintId) {
  const w = game.wire;
  if (w.status !== 'playing' || game.ink < HINT_COSTS[hintId]) return false;
  const tiles = w.def.tiles;
  snapshot(game);
  let applied = false;
  if (hintId === 'pin') {
    for (let i = 0; i < tiles.length; i += 1) {
      if (!w.pinned[i] && w.assignment[i] !== tiles[i].rail) {
        w.assignment[i] = tiles[i].rail;
        w.pinned[i] = true;
        applied = true;
        break;
      }
    }
  } else if (hintId === 'heads') {
    for (const rail of ['A', 'B']) {
      const i = tiles.findIndex((t) => t.rail === rail);
      if (i >= 0 && !w.pinned[i]) { w.assignment[i] = rail; w.pinned[i] = true; applied = true; }
    }
  } else if (hintId === 'line') {
    if (w.def.hasStatic) {
      const i = tiles.findIndex((t) => t.rail === 'X');
      if (i >= 0 && w.assignment[i] !== 'X') { w.assignment[i] = 'X'; w.pinned[i] = true; applied = true; }
    } else {
      const fb = evaluateSplit(w.def, w.assignment.map((a) => a ?? 'A'));
      const segSize = Math.ceil(tiles.length / 3);
      const badSeg = fb.zones.findIndex((z) => z !== 'CLEAR');
      if (badSeg >= 0) {
        for (let i = badSeg * segSize; i < Math.min(tiles.length, (badSeg + 1) * segSize); i += 1) {
          if (!w.pinned[i]) { w.assignment[i] = tiles[i].rail; w.pinned[i] = true; applied = true; }
        }
      }
    }
  }
  if (!applied) { w.history.pop(); return false; }
  game.ink -= HINT_COSTS[hintId];
  w.inkUsed += HINT_COSTS[hintId];
  return true;
}

/**
 * Press TRANSMIT. On a solve the wire is scored and locked; on a miss a
 * Signal Lamp is spent, the feedback (stamps, zones, sync) is stored for
 * the screen, a receipt joins the Transmission Log, and spending the last
 * lamp ends the wire as missed with the canonical split revealed.
 */
export function transmit(game) {
  const w = game.wire;
  if (!canTransmit(game)) return null;
  const fb = evaluateSplit(w.def, w.assignment);
  w.lampsUsed += 1;
  w.lastFeedback = fb;
  if (fb.stampA === 'VALID DECOY' || fb.stampB === 'VALID DECOY') w.sawDecoy = true;
  w.log.push({
    n: w.lampsUsed,
    wordA: fb.wordA,
    wordB: fb.wordB,
    sync: fb.sync,
    scored: fb.scored,
    zones: fb.zones.slice(),
    solved: fb.solved,
  });
  if (fb.solved) {
    game.combo += 1;
    const scored = scoreWire(w.def, {
      solved: true,
      transmitsUsed: w.lampsUsed,
      inkUsed: w.inkUsed,
      altWire: fb.altWire,
      elapsedSeconds: w.elapsed,
      comboIndex: game.combo,
    });
    game.score += scored.total;
    if (w.lampsUsed === 1) game.ink = Math.min(5, game.ink + 1);
    w.status = 'cleared';
    game.results.push({
      wire: w.def, solved: true, transmitsUsed: w.lampsUsed, altWire: fb.altWire,
      points: scored.total, lines: scored.lines, playedA: fb.wordA, playedB: fb.wordB,
      inkUsed: w.inkUsed, elapsed: w.elapsed, sawDecoy: w.sawDecoy,
    });
  } else if (w.lampsUsed >= LAMPS_PER_WIRE) {
    game.combo = 0;
    w.status = 'missed';
    game.results.push({
      wire: w.def, solved: false, transmitsUsed: w.lampsUsed, altWire: false,
      points: 0, lines: [['Missed wire', 0]], playedA: fb.wordA, playedB: fb.wordB,
      inkUsed: w.inkUsed, elapsed: w.elapsed, sawDecoy: w.sawDecoy,
    });
  }
  return fb;
}

/** Advance after a wire resolves; returns false when the edition is over. */
export function advance(game) {
  if (game.wireIndex + 1 >= game.edition.wires.length) {
    game.finished = true;
    return false;
  }
  startWire(game, game.wireIndex + 1);
  return true;
}

export function clearedCount(game) {
  return game.results.filter((r) => r.solved).length;
}

// ---- Persistent press profile (localStorage; absent in headless shots) ----

const PROFILE_KEY = 'crosstalk.profile.v1';

export function emptyProfile() {
  return {
    editions: 0, wiresPlayed: 0, wiresCleared: 0, xp: 0, lifetimeScore: 0,
    streak: 0, hotStreak: 0, bestHotStreak: 0, pressPasses: 0, altWires: 0,
    transmitDist: [0, 0, 0, 0, 0], achievements: {}, archive: {}, lastPlayed: null,
  };
}

export function loadProfile() {
  try {
    const raw = globalThis.localStorage?.getItem(PROFILE_KEY);
    if (!raw) return emptyProfile();
    return { ...emptyProfile(), ...JSON.parse(raw) };
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(profile) {
  try {
    globalThis.localStorage?.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch { /* private mode: the game still plays, nothing persists */ }
}

/** Fold one finished edition into the profile and save it. */
export function recordEdition(profile, game, dateString, totalElapsed) {
  profile.editions += 1;
  profile.wiresPlayed += game.results.length;
  const cleared = clearedCount(game);
  profile.wiresCleared += cleared;
  profile.xp += game.score;
  profile.lifetimeScore += game.score;
  profile.altWires += game.results.filter((r) => r.altWire).length;
  for (const r of game.results) {
    profile.transmitDist[r.solved ? r.transmitsUsed - 1 : 4] += 1;
  }
  if (profile.lastPlayed !== dateString) {
    if (cleared >= 3) {
      profile.streak += 1;
      if (profile.streak % 7 === 0) profile.pressPasses = Math.min(2, profile.pressPasses + 1);
    } else if (profile.pressPasses > 0) {
      profile.pressPasses -= 1;
    } else {
      profile.streak = 0;
    }
    profile.hotStreak = cleared === 5 ? profile.hotStreak + 1 : 0;
    profile.bestHotStreak = Math.max(profile.bestHotStreak, profile.hotStreak);
    profile.lastPlayed = dateString;
  }
  profile.archive[dateString] = cleared;
  const unlock = (id) => { if (!profile.achievements[id]) profile.achievements[id] = dateString; };
  if (cleared > 0) unlock('first-wire');
  if (cleared === 5) unlock('full-press');
  if (game.results.some((r) => r.solved && r.transmitsUsed === 1)) unlock('first-strike');
  if (game.results.some((r) => r.altWire)) unlock('alt-genius');
  const wire4 = game.results[3];
  if (wire4?.solved && wire4.transmitsUsed === 1) unlock('noise-canceller');
  const wire5 = game.results[4];
  if (wire5?.solved && wire5.inkUsed === 0) unlock('blindfolded');
  if (game.results.every((r) => r.inkUsed === 0) && cleared > 0) unlock('no-ink');
  if (game.results.some((r) => r.solved && r.sawDecoy)) unlock('decoy-dodger');
  if (cleared === 5 && totalElapsed < 180) unlock('sprinter');
  if (profile.streak >= 7) unlock('weekly');
  if (profile.wiresCleared >= 100) unlock('veteran');
  saveProfile(profile);
  return profile;
}

export function leagueOf(profile) {
  return leagueFor(profile.xp);
}
