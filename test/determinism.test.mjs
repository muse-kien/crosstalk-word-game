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
import { createGame, canTransmit, cycleTile, railCounts, setTile, transmit, advance, undo, useHint } from '../game/src/wire-session.js';
import { isWord } from '../game/src/wordbank.js';
import { coachStep, contextLine, fmtNum, peakCombo, railReadout, renderFront, renderPlay, renderProof, transmitBlocker } from '../game/src/stage-render.js';
import { demoProfile, stageFront, stagePlay, stageProof, stageSolved } from '../game/tools/shots.js';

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

// 9. v4/v5 presentation invariants: the readouts are pure functions of
// the recorded state — the TRANSMIT blocker names only the two silent
// blockers, and the word-first proof sheet prints the pinned seed-3
// pairs (incl. the genuine BREAM/STEAD Alt-Wire) without touching a
// single score.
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
  assert.match(proofHtml, /FINAL EDITION — <b class="num">3,025<\/b> PTS/);
  assert.match(proofHtml, /BREAM/);
  assert.match(proofHtml, /STEAD/);
  assert.match(proofHtml, /ALT-WIRE \+75/);
  assert.match(proofHtml, /PEAK COMBO/);
  const playHtml = renderPlay({ game: g, profile: demoProfile(), editionNo: 1, dateLabel: '', practice: false, hintOpen: false, soundOn: true });
  assert.match(playHtml, /8 \/ 8 SORTED/);
  assert.match(playHtml, /armnote/);
  console.log('ok 9 - readouts: TRANSMIT blocker, peak combo and the word-first proof derive from recorded state only');
}

// 10. v5/v6 dossier staging: the play frames are one real run of seed 3.
// The cover sits at 8/10 along the genuine ALT split (the Ink rail
// already spells BREAM, a complete word; two Vermilion tiles still ride
// the tape), the solved frame's Wire-2 result is byte-identical to the
// proof run's, and the third frame is the Front Page itself — worked
// example, HOW TO PLAY and controls under the honest exhibition
// banner (the staged edition is seed 3, not a real day's Dispatch).
{
  const cover = stagePlay(3);
  assert.equal(cover.game.wireIndex, 1);
  assert.deepEqual(railCounts(cover.game), { a: 5, b: 3, x: 0, free: 2 });
  assert.equal(railWord(cover.game.wire.def.tiles, cover.game.wire.assignment, 'A'), 'BREAM');
  assert.equal(railReadout(cover.game.wire, 'A').state, 'valid');
  assert.equal(railReadout(cover.game.wire, 'B').state, 'building');
  assert.equal(cover.game.results[0].points, 450);
  const coverHtml = renderPlay({ ...cover, practice: false, hintOpen: false, soundOn: true });
  assert.match(coverHtml, /UNBRAID ONE TAPE INTO TWO WORDS/);
  assert.match(coverHtml, /ANY 2 WORDS WIN/);
  assert.match(coverHtml, /BREAM/);
  assert.match(coverHtml, /SEEDED EXHIBITION/);

  const solved = stageSolved(3);
  const proofRun = stageProof(3);
  assert.equal(solved.game.results.length, 2);
  assert.equal(solved.game.results[1].altWire, true);
  assert.equal(solved.game.results[1].playedA, 'BREAM');
  assert.equal(solved.game.results[1].playedB, 'STEAD');
  assert.deepEqual(solved.game.results[1], proofRun.game.results[1]);
  assert.deepEqual(solved.game.results[0], proofRun.game.results[0]);
  assert.equal(solved.game.score, 1000);

  const front = stageFront(3);
  assert.equal(front.screen, 'front');
  const frontHtml = renderFront({ ...front, soundOn: true });
  assert.match(frontHtml, /HOW TO PLAY/);
  assert.match(frontHtml, /W I N D/);
  assert.match(frontHtml, /R A I N/);
  assert.match(frontHtml, /CONTROLS/);
  assert.match(frontHtml, /SEEDED EXHIBITION/);
  assert.doesNotMatch(frontHtml, /DEC 02/);
  console.log('ok 10 - v6 staging: cover 8/10 on the real ALT split; solved frame matches the proof run; front frame carries the rulebook');
}

// 11. v6 dictionary completion (SPEC-CT-2): genuine common words now
// validate across A–Z — in v5 the list stopped at GYRO, so most H–Z
// words were rejected — and the proper nouns are gone. PAIRS is
// untouched (the pinned proofs in test 8 already prove that).
{
  for (const w of ['STORE', 'TIME', 'WORD', 'PINK', 'SEAT', 'HELLO', 'WIRE', 'TAPE',
    'READ', 'WORK', 'PLAY', 'SALT', 'STAR', 'WORLD', 'HOUSE', 'LIGHT', 'WATER', 'MUSIC',
    'NIGHT', 'HAPPY', 'QUEEN', 'JUMP', 'KING', 'LONG', 'MAKE', 'OVER', 'VERY', 'WANT',
    'YEAR', 'HIDES']) {
    assert.equal(isWord(w), true, `${w} must validate`);
  }
  for (const w of ['ERIC', 'ERIN', 'ERMA', 'ERNEST', 'FRANCE', 'FRENCH', 'GREEK', 'GIPSY']) {
    assert.equal(isWord(w), false, `${w} must not validate`);
  }
  console.log('ok 11 - dictionary: common A–Z words validate; proper nouns pruned');
}

// 12. v6 clip reporting (SPEC-CT-3): the context line and the proof
// sheet name the tile the PLAYER clipped, never the canonical rogue
// letter — the old line leaked the answer whenever any tile was
// clipped, and contradicted the Clip dock on a non-canonical clip.
{
  const w4 = buildEdition(3).wires[3];
  assert.equal(w4.hasStatic, true);
  const xi = w4.tiles.findIndex((t) => t.rail === 'X');
  assert.equal(w4.tiles[xi].ch, 'L');
  const other = w4.tiles.findIndex((t) => t.rail !== 'X' && t.ch !== 'L');
  const g = createGame({ seed: 3, wires: [w4] });
  setTile(g, other, 'X');
  assert.equal(contextLine(g.wire, railCounts(g)),
    `WIRE 4 INTERFERENCE — STATIC CLIP: TILE '${w4.tiles[other].ch}' HELD OUT OF PLAY (1/1)`);
  const g2 = createGame({ seed: 3, wires: [w4] });
  setTile(g2, xi, 'X');
  assert.match(contextLine(g2.wire, railCounts(g2)), /TILE 'L' HELD OUT OF PLAY \(1\/1\)/);

  const proofRun = stageProof(3);
  assert.equal(proofRun.game.results[3].clippedIndex, xi);
  const proofHtml = renderProof({ game: proofRun.game, profile: demoProfile(), editionNo: 42, dateLabel: 'SEEDED EXHIBITION' });
  assert.match(proofHtml, /CLIPPED L/);
  const fake = {
    wire: w4, solved: true, transmitsUsed: 1, altWire: false, points: 10,
    lines: [['Base', 10]], playedA: w4.wordA, playedB: w4.wordB,
    inkUsed: 0, elapsed: 10, sawDecoy: false, staticCorrect: false, clippedIndex: other,
  };
  const fakeHtml = renderProof({
    game: { results: [fake], score: 10, ink: 3 }, profile: demoProfile(), editionNo: 42, dateLabel: 'SEEDED EXHIBITION',
  });
  assert.match(fakeHtml, new RegExp(`CLIPPED ${w4.tiles[other].ch}`));
  assert.doesNotMatch(fakeHtml, /CLIPPED L/);
  console.log('ok 12 - clip reporting names the player\'s clipped tile, not the canonical rogue');
}

// 13. v6 single-clip invariant (SPEC-CT-4): clipping a second tile
// evicts the first, so counts.x can never reach 2 and strand the wire
// with TRANSMIT dark; the struck tape cell renders as a button, so a
// clipped tile can always be clicked back.
{
  const w4 = buildEdition(3).wires[3];
  const g = createGame({ seed: 3, wires: [w4] });
  const [a, b, c] = w4.tiles.map((t, i) => (t.rail !== 'X' ? i : -1)).filter((i) => i >= 0);
  setTile(g, a, 'X');
  assert.equal(railCounts(g).x, 1);
  setTile(g, b, 'X');
  assert.equal(railCounts(g).x, 1);
  assert.equal(g.wire.assignment[a], null);
  assert.equal(g.wire.assignment[b], 'X');
  setTile(g, c, 'B');
  setTile(g, a, 'X');
  cycleTile(g, c); // B -> X: evicts a
  assert.equal(railCounts(g).x, 1);
  assert.equal(g.wire.assignment[a], null);
  assert.equal(g.wire.assignment[c], 'X');
  const html = renderPlay({ game: g, profile: demoProfile(), editionNo: 42, dateLabel: 'SEEDED EXHIBITION', practice: false, hintOpen: false, soundOn: true });
  assert.match(html, /<button class="ghostcell struck" data-action="tile"/);
  w4.tiles.forEach((t, i) => setTile(g, i, t.rail));
  assert.equal(canTransmit(g), true);
  console.log('ok 13 - single-clip invariant: a second clip evicts the first; struck cell is clickable');
}

// 14. v6 hint commit point (SPEC-CT-5): a hint spends its Ink for
// good — undo right after a hint is a no-op (the refund exploit is
// closed), while moves made after the hint stay undoable.
{
  const g = createGame(buildEdition(18));
  const inkBefore = g.ink;
  assert.equal(useHint(g, 'pin'), true);
  assert.equal(g.ink, inkBefore - 1);
  const pinnedAfter = g.wire.pinned.slice();
  const assignAfter = g.wire.assignment.slice();
  undo(g);
  assert.equal(g.ink, inkBefore - 1);
  assert.deepEqual(g.wire.pinned, pinnedAfter);
  assert.deepEqual(g.wire.assignment, assignAfter);
  const free = g.wire.assignment.findIndex((v) => v === null);
  assert.ok(free >= 0);
  setTile(g, free, 'A');
  undo(g);
  assert.equal(g.wire.assignment[free], null);
  console.log('ok 14 - hints are commit points: no Ink refund via undo; later moves still undo');
}

// 15. v6 minor pack (SPEC-CT-6): (a) an 'X' tile is never "exact", so
// LOCKED / VALID DECOY stamps are invariant under a wholesale rail
// swap; (b) the masthead score pill goes through fmtNum like the
// proof sheet's figures.
{
  const wire = {
    number: 4, beat: null, blind: false, wordA: 'TEAM', wordB: 'BIRD', lenA: 4, lenB: 4,
    hasStatic: true, parSeconds: 90, basePoints: 300,
    tiles: [
      { ch: 'B', rail: 'B' }, { ch: 'T', rail: 'A' }, { ch: 'I', rail: 'B' },
      { ch: 'E', rail: 'A' }, { ch: 'I', rail: 'X' }, { ch: 'R', rail: 'B' },
      { ch: 'A', rail: 'A' }, { ch: 'D', rail: 'B' }, { ch: 'M', rail: 'A' },
    ],
  };
  // Swapped build: canonical B tiles ride rail A and the rogue 'I'
  // tile sits on rail A in place of the real I, so rail A spells BIRD
  // while rail B garbles. Under the old railIsExact the clipped rogue
  // counted as a canonical Ink tile and this rail read LOCKED.
  const swappedBuild = ['A', 'B', 'B', 'B', 'A', 'A', 'B', 'A', 'B'];
  const fbS = evaluateSplit(wire, swappedBuild);
  assert.equal(fbS.wordA, 'BIRD');
  assert.equal(fbS.stampA, 'VALID DECOY');
  assert.equal(fbS.stampB, 'GARBLED');
  const mirror = swappedBuild.map((v) => (v === 'A' ? 'B' : 'A'));
  const fbM = evaluateSplit(wire, mirror);
  assert.equal(fbM.wordB, 'BIRD');
  assert.equal(fbM.stampB, fbS.stampA);
  assert.equal(fbM.stampA, fbS.stampB);

  assert.equal(fmtNum(3025), '3,025');
  assert.equal(fmtNum(450), '450');
  const proofHtml = renderProof({ game: stageProof(3).game, profile: demoProfile(), editionNo: 42, dateLabel: 'SEEDED EXHIBITION' });
  assert.match(proofHtml, /SCORE <b class="num">3,025<\/b>/);
  console.log('ok 15 - minor pack: X tile never exact (stamps swap-invariant); masthead score uses fmtNum');
}

console.log('ALL TESTS PASSED');
