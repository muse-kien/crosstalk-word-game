// The CROSSTALK puzzle engine: interleaving, the seeded Daily Dispatch
// generator, and the feedback maths (zone signals, sync ratio, dictionary
// stamps) that TRANSMIT reports.
//
// A puzzle is a tape: an ordered list of tiles. Each tile carries one
// letter and, in the canonical solution, the rail it belongs to ('A' for
// the Ink rail, 'B' for the Vermilion rail, 'X' for the rogue static
// letter on Wire 4). Reading only the 'A' tiles left to right spells the
// first word; reading only the 'B' tiles spells the second. A player's
// assignment never reorders tiles, so a split is fully described by one
// rail choice per tile.

import { fnv1a, mulberry32, pick, shuffled } from './prng.js';
import { BEATS, isWord, pairsForPattern } from './wordbank.js';

/** Letters plausible enough to hide as Wire 4's rogue static letter. */
const STATIC_LETTERS = 'EARTSNLO';

/**
 * Riffle-shuffle two words into one tape, preserving each word's internal
 * order. The seeded interleaver rejects shuffles that feel unmixed: no
 * run of more than `maxRun` tiles from one word, and at least 55% of
 * neighbouring tile pairs must alternate rails, so the tape always looks
 * braided rather than two words glued together.
 */
export function interleave(wordA, wordB, rng, maxRun = 2) {
  const total = wordA.length + wordB.length;
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const tiles = [];
    let i = 0;
    let j = 0;
    while (i < wordA.length || j < wordB.length) {
      const canA = i < wordA.length;
      const canB = j < wordB.length;
      const takeA = canA && (!canB || rng() < wordA.length / (wordA.length + wordB.length) + (rng() - 0.5) * 0.4);
      if (takeA) { tiles.push({ ch: wordA[i], rail: 'A' }); i += 1; }
      else { tiles.push({ ch: wordB[j], rail: 'B' }); j += 1; }
    }
    if (tiles.length !== total) continue;
    if (!isWellBraided(tiles, maxRun)) continue;
    return tiles;
  }
  // Deterministic fallback: strict alternation, then the leftovers.
  const tiles = [];
  let i = 0;
  let j = 0;
  while (i < wordA.length || j < wordB.length) {
    if (i < wordA.length) { tiles.push({ ch: wordA[i], rail: 'A' }); i += 1; }
    if (j < wordB.length) { tiles.push({ ch: wordB[j], rail: 'B' }); j += 1; }
  }
  return tiles;
}

function isWellBraided(tiles, maxRun) {
  let run = 1;
  let alternations = 0;
  for (let k = 1; k < tiles.length; k += 1) {
    if (tiles[k].rail === tiles[k - 1].rail) {
      run += 1;
      if (run > maxRun) return false;
    } else {
      run = 1;
      alternations += 1;
    }
  }
  return alternations >= Math.floor((tiles.length - 1) * 0.55);
}

/** Insert the rogue static letter into the middle 60% of a tape (Wire 4). */
export function injectStatic(tiles, rng) {
  const letter = pick(rng, STATIC_LETTERS.split(''));
  const lo = Math.floor(tiles.length * 0.2);
  const hi = Math.ceil(tiles.length * 0.8);
  const at = lo + Math.floor(rng() * Math.max(1, hi - lo));
  const copy = tiles.slice();
  copy.splice(at, 0, { ch: letter, rail: 'X' });
  return copy;
}

/**
 * Build the five wires of one Daily Dispatch from a numeric seed.
 * Wire plan (the game's difficulty ramp):
 *   1: 4+4 with theme clue      2: 5+5 with theme clue
 *   3: 5+6 asymmetric, clue     4: 5+5 plus one static letter to eject
 *   5: 6+6, blind (no clue)
 * The same seed always builds the same dispatch, pair for pair and tile
 * for tile, which the determinism test and the screenshot scenes rely on.
 */
export function buildEdition(seed) {
  const rng = mulberry32(seed >>> 0);
  const plan = [
    { lenA: 4, lenB: 4, clue: true, staticTile: false },
    { lenA: 5, lenB: 5, clue: true, staticTile: false },
    { lenA: 5, lenB: 6, clue: true, staticTile: false },
    { lenA: 5, lenB: 5, clue: true, staticTile: true },
    { lenA: 6, lenB: 6, clue: false, staticTile: false },
  ];
  const usedPairs = new Set();
  const usedWords = new Set();
  const wires = plan.map((step, index) => {
    // Prefer pairs whose words have not appeared on an earlier wire, so a
    // Dispatch never repeats a word (ORBIT on Wire 2 and again on Wire 4);
    // if that filter ever emptied a pool, fall back to pair-level dedup.
    const fresh = shuffled(rng, pairsForPattern(step.lenA, step.lenB))
      .filter((p) => !usedPairs.has(`${p[1]}|${p[2]}`) && !usedWords.has(p[1]) && !usedWords.has(p[2]));
    const pool = fresh.length > 0 ? fresh
      : shuffled(rng, pairsForPattern(step.lenA, step.lenB))
        .filter((p) => !usedPairs.has(`${p[1]}|${p[2]}`));
    const chosen = pool[0];
    usedPairs.add(`${chosen[1]}|${chosen[2]}`);
    usedWords.add(chosen[1]);
    usedWords.add(chosen[2]);
    const [beatIndex, wordA, wordB] = chosen;
    let tiles = interleave(wordA, wordB, rng, index >= 3 ? 3 : 2);
    if (step.staticTile) tiles = injectStatic(tiles, rng);
    return {
      number: index + 1,
      beat: step.clue ? BEATS[beatIndex] : null,
      blind: !step.clue,
      wordA,
      wordB,
      lenA: wordA.length,
      lenB: wordB.length,
      hasStatic: step.staticTile,
      tiles,
      parSeconds: [45, 60, 75, 90, 120][index],
      basePoints: [150, 200, 250, 300, 400][index],
    };
  });
  return { seed: seed >>> 0, wires };
}

/** The Daily Dispatch for a calendar date string "YYYY-MM-DD". */
export function buildDailyEdition(dateString) {
  return buildEdition(fnv1a(`crosstalk-daily-${dateString}`));
}

/** The letters a player's assignment puts on one rail, in tape order. */
export function railWord(tiles, assignment, rail) {
  let out = '';
  for (let i = 0; i < tiles.length; i += 1) {
    if (assignment[i] === rail) out += tiles[i].ch;
  }
  return out;
}

/**
 * Compare a complete assignment against the canonical solution and the
 * dictionary. Returns everything the play screen renders after TRANSMIT:
 * per-rail stamps, the 3-zone signal bar, the sync ratio, and the win
 * verdict (canonical solve, ALT-WIRE solve, or no solve). The canonical
 * orientation that matches more tiles is used, because swapping the two
 * rails wholesale is always an equivalent split.
 */
// forcedSwapped (optional): once a hint has riveted a tile to a rail, the
// wire's orientation is physically locked — pinned tiles cannot move —
// so feedback and later hints must judge against that orientation rather
// than re-deriving it from the majority of placed tiles.
export function evaluateSplit(wire, assignment, forcedSwapped) {
  const tiles = wire.tiles;
  const wordA = railWord(tiles, assignment, 'A');
  const wordB = railWord(tiles, assignment, 'B');
  const validA = isWord(wordA);
  const validB = isWord(wordB);

  // Orientation: identity (player A = canonical A) or swapped.
  let syncIdentity = 0;
  let syncSwapped = 0;
  let scored = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    if (tiles[i].rail === 'X') continue;
    scored += 1;
    if (assignment[i] === tiles[i].rail) syncIdentity += 1;
    else if (assignment[i] === 'A' || assignment[i] === 'B') syncSwapped += 1;
  }
  const swapped = forcedSwapped !== undefined ? forcedSwapped : syncSwapped > syncIdentity;
  let sync = swapped ? syncSwapped : syncIdentity;

  // Zones: the tape in three segments; per segment count tiles that sit on
  // the wrong rail (under the better orientation). The static tile counts
  // as wrong in its segment until it actually sits in the Static Clip, so
  // a segment holding the rogue letter on a rail never reports CLEAR.
  let zones = [];
  const segSize = Math.ceil(tiles.length / 3);
  for (let s = 0; s < 3; s += 1) {
    let wrong = 0;
    for (let i = s * segSize; i < Math.min(tiles.length, (s + 1) * segSize); i += 1) {
      if (tiles[i].rail === 'X') {
        if (assignment[i] !== 'X') wrong += 1;
        continue;
      }
      const expected = swapped ? (tiles[i].rail === 'A' ? 'B' : 'A') : tiles[i].rail;
      if (assignment[i] !== expected) wrong += 1;
    }
    zones.push(wrong === 0 ? 'CLEAR' : wrong === 1 ? '1 SWAP' : '2+ SWAPS');
  }

  const canonicalPair = [wire.wordA, wire.wordB].sort().join('|');
  const playedPair = [wordA, wordB].sort().join('|');
  // A solve must be a COMPLETE split: every tile placed, the rail lengths
  // fitting the wire (either way round), and exactly one tile in the
  // Static Clip on a static wire. (TRANSMIT already gates on this via
  // canTransmit; the check lives here too so the verdict is honest for
  // any caller.)
  let countA = 0;
  let countB = 0;
  let countX = 0;
  let unplaced = 0;
  for (const a of assignment) {
    if (a === 'A') countA += 1;
    else if (a === 'B') countB += 1;
    else if (a === 'X') countX += 1;
    else unplaced += 1;
  }
  const countsFit = (countA === wire.lenA && countB === wire.lenB)
    || (countA === wire.lenB && countB === wire.lenA);
  const solved = validA && validB && unplaced === 0 && countsFit
    && (!wire.hasStatic || countX === 1);
  const altWire = solved && playedPair !== canonicalPair;

  // The static letter counts as correctly ejected when the canonical
  // static tile itself is in the Clip — or when the tile in the Clip is
  // its identical twin letter and the rails still spell the canonical
  // pair, an outcome no player (or observer) can tell apart.
  let staticCorrect = !wire.hasStatic
    || tiles.every((t, i) => t.rail !== 'X' || assignment[i] === 'X');
  if (!staticCorrect && solved && !altWire) {
    const xi = tiles.findIndex((t) => t.rail === 'X');
    const ei = assignment.findIndex((a) => a === 'X');
    if (ei >= 0 && tiles[ei].ch === tiles[xi].ch) staticCorrect = true;
  }

  // On a solve the player's split IS a perfect separation of the tape, so
  // the feedback says so: full sync, every zone CLEAR — never a red
  // "2+ SWAPS" stamped on a wire the player just cleared.
  if (solved) {
    sync = scored;
    zones = ['CLEAR', 'CLEAR', 'CLEAR'];
  }

  // A rail whose tiles are exactly the canonical ones (under the better
  // orientation) has stolen nothing from the other rail: on a static
  // wire, where the rogue letter alone can garble the far rail, such a
  // rail reads LOCKED, not VALID DECOY. The static tile itself is never
  // exact: under the swapped orientation the naive rail flip would map
  // its 'X' to 'A' and count a clipped rogue as a canonical Ink tile,
  // flipping LOCKED / VALID DECOY stamps (and sawDecoy) under a swap.
  const railIsExact = (rail) => tiles.every((t, i) => assignment[i] !== rail
    || (t.rail !== 'X' && (swapped ? (t.rail === 'A' ? 'B' : 'A') : t.rail) === rail));
  const stampFor = (valid, otherValid, rail) => {
    if (!valid) return 'GARBLED';
    if (otherValid) return 'LOCKED';
    if (wire.hasStatic && railIsExact(rail)) return 'LOCKED';
    return 'VALID DECOY';
  };

  return {
    wordA,
    wordB,
    validA,
    validB,
    stampA: stampFor(validA, validB, 'A'),
    stampB: stampFor(validB, validA, 'B'),
    zones,
    sync,
    scored,
    swapped,
    staticCorrect,
    solved,
    altWire,
  };
}
