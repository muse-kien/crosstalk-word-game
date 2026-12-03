// Determinism and rules tests for CROSSTALK (plain Node, no framework).
// Run: node test/determinism.test.mjs
//
// Asserts the properties the entry promises:
//  - the same seed builds the same Daily Dispatch, tile for tile;
//  - interleaving preserves each word's internal letter order;
//  - a canonical split always solves, and feedback (zones, sync, stamps)
//    is identical on repeated evaluation;
//  - scoring is a pure function of the wire result;
//  - a full edition can be played end to end through the engine.

import assert from 'node:assert/strict';
import { fnv1a, mulberry32 } from '../game/src/prng.js';
import { buildDailyEdition, buildEdition, evaluateSplit, interleave, railWord } from '../game/src/puzzle.js';
import { scoreWire } from '../game/src/scoring.js';
import { createGame, setTile, transmit, advance, useHint } from '../game/src/game.js';
import { isWord } from '../game/src/wordbank.js';
import { coachStep, peakCombo, renderPlay, renderProof, transmitBlocker } from '../game/src/render.js';
import { demoProfile, stageProof } from '../game/src/shots.js';

// 1. Same seed -> same stream, same edition, same daily date -> same wires.
{
  const a = mulberry32(42);
  const b = mulberry32(42);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.deepEqual(buildEdition(18), buildEdition(18));
  assert.deepEqual(buildDailyEdition('2026-12-02'), buildDailyEdition('2026-12-02'));
  assert.notDeepEqual(buildEdition(18), buildEdition(19));
  assert.equal(fnv1a('crosstalk'), fnv1a('crosstalk'));
  console.log('ok 1 - seeded PRNG and edition builder are deterministic');
}

// 2. Interleaving preserves order: each rail reads back its own word.
{
  const rng = mulberry32(7);
  for (const [wa, wb] of [['STORM', 'CLOUD'], ['BREAD', 'STEAM'], ['ANCHOR', 'BEACON']]) {
    const tiles = interleave(wa, wb, rng);
    const assignment = tiles.map((t) => t.rail);
    assert.equal(railWord(tiles, assignment, 'A'), wa);
    assert.equal(railWord(tiles, assignment, 'B'), wb);
    assert.equal(tiles.length, wa.length + wb.length);
  }
  console.log('ok 2 - interleave preserves each word\'s letter order');
}

// 3. Canonical split solves with full sync and CLEAR zones; evaluation repeats.
{
  const edition = buildEdition(18);
  for (const wire of edition.wires) {
    const assignment = wire.tiles.map((t) => t.rail);
    const fb = evaluateSplit(wire, assignment);
    assert.equal(fb.solved, true, `${wire.wordA}/${wire.wordB} should solve`);
    assert.equal(fb.sync, fb.scored);
    assert.deepEqual(fb.zones, ['CLEAR', 'CLEAR', 'CLEAR']);
    assert.equal(fb.altWire, false);
    assert.deepEqual(evaluateSplit(wire, assignment), fb);
  }
  // The design's worked Alt-Wire example must hold: BREAD/STEAM tape can
  // also be split as BREAM/STEAD when the tape order admits it.
  assert.equal(isWord('BREAM'), true);
  assert.equal(isWord('STEAD'), true);
  console.log('ok 3 - canonical splits solve; feedback is stable and readable');
}

// 4. Scoring is pure and matches the printed rules.
{
  const wire = buildEdition(18).wires[1]; // base 200
  const result = { solved: true, transmitsUsed: 1, inkUsed: 0, altWire: false, elapsedSeconds: 30, comboIndex: 1 };
  const s1 = scoreWire(wire, result);
  assert.deepEqual(scoreWire(wire, result), s1);
  assert.equal(s1.total, 200 + 150 + 100 + 50); // base + efficiency + clean press + par pace
  assert.equal(scoreWire(wire, { ...result, solved: false }).total, 0);
  console.log('ok 4 - scoring is a pure function of the wire result');
}

// 5. A full edition plays end to end through the engine and finishes.
{
  const game = createGame(buildEdition(18));
  let guard = 0;
  while (!game.finished && guard < 10) {
    guard += 1;
    const w = game.wire;
    w.def.tiles.forEach((t, i) => setTile(game, i, t.rail));
    const fb = transmit(game);
    assert.equal(fb.solved, true);
    if (!advance(game)) break;
  }
  assert.equal(game.results.length, 5);
  assert.equal(game.results.every((r) => r.solved), true);
  assert.ok(game.score >= 1300, `expected a real score, got ${game.score}`);
  console.log(`ok 5 - full 5-wire edition plays end to end (score ${game.score})`);
}

// 6. Edition quality invariants over a seed sweep: no word repeats across
// the five wires, and a solved wire always reports full sync + CLEAR zones
// (even an Alt-Wire solve, whose split is a perfect separation by definition).
{
  for (let seed = 1; seed <= 300; seed += 1) {
    const edition = buildEdition(seed);
    const words = edition.wires.flatMap((w) => [w.wordA, w.wordB]);
    assert.equal(new Set(words).size, 10, `seed ${seed} repeats a word`);
    for (const wire of edition.wires) {
      const fb = evaluateSplit(wire, wire.tiles.map((t) => t.rail));
      assert.equal(fb.solved, true);
      assert.equal(fb.sync, fb.scored);
      assert.deepEqual(fb.zones, ['CLEAR', 'CLEAR', 'CLEAR']);
      assert.equal(fb.staticCorrect, true);
    }
  }
  console.log('ok 6 - 300 seeded editions: no repeated words; solved feedback is full sync, all zones CLEAR');
}

// 7. Hint orientation lock: once a hint rivets a tile, later hints must
// honor that orientation even if the player's unpinned tiles outvote it —
// a second hint riveting the opposite way round would contradict the
// first and soft-lock the wire.
{
  const game = createGame(buildEdition(18));
  const w = game.wire;
  const tiles = w.def.tiles;
  assert.equal(useHint(game, 'pin'), true);
  const firstPin = tiles.findIndex((t, i) => w.pinned[i] && t.rail !== 'X');
  assert.ok(firstPin >= 0);
  assert.equal(w.assignment[firstPin], tiles[firstPin].rail);
  let flooded = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    if (w.pinned[i] || tiles[i].rail === 'X') continue;
    setTile(game, i, tiles[i].rail === 'A' ? 'B' : 'A');
    flooded += 1;
  }
  assert.ok(flooded >= 3);
  // Sanity: a majority-derived orientation really would have flipped.
  assert.equal(evaluateSplit(w.def, w.assignment).swapped, true);
  assert.equal(useHint(game, 'heads'), true);
  for (let i = 0; i < tiles.length; i += 1) {
    if (!w.pinned[i] || tiles[i].rail === 'X') continue;
    assert.equal(w.assignment[i], tiles[i].rail, `pin ${i} contradicts the locked orientation`);
  }
  console.log('ok 7 - hints honor the orientation locked by the first rivet');
}

// 8. v3 feature invariants: the scored proofs are pinned to their exact
// values (any scoring drift fails here, loudly), and the Training Wire +
// Desk Coach are deterministic functions of the seeded state.
{
  const g18 = createGame(buildEdition(18));
  let guard = 0;
  while (!g18.finished && guard < 10) {
    guard += 1;
    g18.wire.def.tiles.forEach((t, i) => setTile(g18, i, t.rail));
    transmit(g18);
    if (!advance(g18)) break;
  }
  assert.equal(g18.score, 3050, 'seed-18 full-edition score must stay 3050');
  assert.equal(stageProof(3).game.score, 3025, 'seed-3 proof score must stay 3025');

  const wire = buildEdition(1968).wires[0];
  assert.deepEqual(buildEdition(1968).wires[0], wire);
  assert.equal(wire.wordA, 'PINE');
  assert.equal(wire.wordB, 'BARK');
  const pg = createGame({ seed: 1968, wires: [wire] });
  assert.match(coachStep(pg).title, /STEP 1/);
  wire.tiles.forEach((t, i) => setTile(pg, i, t.rail));
  assert.match(coachStep(pg).title, /STEP 3/);
  assert.equal(transmit(pg).solved, true);
  assert.match(coachStep(pg).title, /CLEARED/);
  console.log('ok 8 - scored proofs pinned (3050 / 3025); Training Wire coach steps are deterministic');
}

// 9. v4 presentation invariants: the new readouts are pure functions of
// the recorded state — the TRANSMIT blocker names only the two silent
// blockers, and the proof sheet's peak combo / top wire derive from the
// pinned seed-3 results without touching a single score.
{
  const g = createGame(buildEdition(18));
  assert.equal(transmitBlocker(g), null); // tiles still on the tape: silent
  g.wire.def.tiles.forEach((t, i) => setTile(g, i, t.rail));
  assert.equal(transmitBlocker(g), null); // canonical split: TRANSMIT armed
  const ai = g.wire.assignment.findIndex((a) => a === 'A');
  setTile(g, ai, 'B'); // every tile placed, counts now 3 + 5 on a 4 + 4 wire
  assert.match(transmitBlocker(g), /RAILS MUST READ 4 \+ 4 LETTERS — NOW 3 \+ 5/);

  const w4 = buildEdition(18).wires[3];
  assert.equal(w4.hasStatic, true);
  const gs = createGame({ seed: 18, wires: [w4] });
  w4.tiles.forEach((t, i) => setTile(gs, i, t.rail));
  assert.equal(transmitBlocker(gs), null); // rogue tile ejected: armed
  setTile(gs, w4.tiles.findIndex((t) => t.rail === 'X'), 'A');
  assert.match(transmitBlocker(gs), /STATIC CLIP/);

  const proof = stageProof(3);
  assert.equal(peakCombo(proof.game.results), 5);
  const proofHtml = renderProof({ game: proof.game, profile: demoProfile(), editionNo: 42, dateLabel: 'DEC 02 · DAILY EDITION' });
  assert.match(proofHtml, /TOP WIRE/);
  assert.match(proofHtml, /PEAK COMBO/);
  const playHtml = renderPlay({ game: g, profile: demoProfile(), editionNo: 1, dateLabel: '', practice: false, hintOpen: false, soundOn: true });
  assert.match(playHtml, /SORTED <b class="num">8\/8<\/b> TILES/);
  assert.match(playHtml, /armnote/);
  console.log('ok 9 - v4 readouts: TRANSMIT blocker, peak combo and top wire derive from recorded state only');
}

console.log('ALL TESTS PASSED');
