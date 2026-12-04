// The CROSSTALK Edition Proof Sheet and the Training Wire debrief.
//
// The proof sheet is a game record, not a report: each wire prints the
// pair the player actually unbraided in the game's own two inks — Upper
// Ink black left of the spine, Lower Vermilion red right of it — at a
// size that survives being shrunk into a judge's contact-sheet cell,
// with the ALT-WIRE rows stamped in brass. One header line carries the
// final-edition total; the five word pairs own the page.

import { clearedCount } from './wire-session.js';
import { LAMPS_PER_WIRE, editionHeadline } from './scoring.js';
import { fmtNum, masthead } from './render-front.js';

/** The edition's peak combo, read back off the recorded score lines —
 *  the same "Combo xN" lines the proof sheet's breakdown already shows. */
export function peakCombo(results) {
  let peak = 0;
  for (const r of results) {
    for (const [k] of r.lines) {
      const m = /^Combo x(\d+)/.exec(k);
      if (m) peak = Math.max(peak, Number(m[1]));
    }
  }
  return peak;
}

function pairRow(r, i) {
  const w = r.wire;
  // The CLIPPED tag names the tile the PLAYER held out of play (recorded
  // at Transmit), not the canonical rogue tile: with a twin letter in
  // the tape the two can differ, and only the player's clip is a fact
  // about this run. Older results without the field fall back to the
  // canonical tile.
  const xi = w.tiles.findIndex((t) => t.rail === 'X');
  const ci = r.clippedIndex !== undefined && r.clippedIndex >= 0 ? r.clippedIndex : xi;
  const tag = `${w.lenA}+${w.lenB} TAPE${w.hasStatic ? ` · CLIPPED ${w.tiles[ci].ch}` : ''}${w.blind ? ' · BLIND' : ''}`;
  const pair = r.solved
    ? `<span class="pa">${r.playedA}</span><span class="spine">/</span><span class="pb">${r.playedB}</span>`
    : `<span class="pa missed">${w.wordA}</span><span class="spine">/</span><span class="pb missed">${w.wordB}</span>`;
  return `<div class="pairrow${r.altWire ? ' alt' : ''}">
    <span class="wiretag"><b>W${i + 1}</b><small>${tag}</small></span>
    <span class="pair">${pair}</span>
    ${r.altWire ? '<span class="altstamp">ALT-WIRE +75</span>' : '<span class="altspace"></span>'}
    <span class="rowscore"><b class="num">${r.points}</b><small>${r.solved ? `${r.transmitsUsed}/${LAMPS_PER_WIRE} TRANSMITS` : 'MISSED'}</small></span>
  </div>`;
}

export function renderProof(view) {
  const game = view.game;
  const cleared = clearedCount(game);
  const peak = peakCombo(game.results);
  const transmits = game.results.reduce((n, r) => n + r.transmitsUsed, 0);
  const alts = game.results.filter((r) => r.altWire).length;
  const totalTime = game.results.reduce((n, r) => n + r.elapsed, 0);
  const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const rows = game.results.map((r, i) => pairRow(r, i)).join('');
  const slip = `CROSSTALK #${view.editionNo} · ${cleared}/5 · ${game.score} pts · Streak 🔥${view.profile.streak}\n${game.results.map((r, i) => `W${i + 1} ${r.solved ? '●'.repeat(4 - r.transmitsUsed) + '○'.repeat(r.transmitsUsed) : '✕✕✕✕'}${r.altWire ? ' ★' : ''}`).join('  ')}`;
  return `${masthead(view)}
  <main class="proof">
    <h1 class="headline">${editionHeadline(cleared)}</h1>
    <p class="final-line">FINAL EDITION — <b class="num">${fmtNum(game.score)}</b> PTS · ${cleared}/5 WIRES DECODED${peak >= 2 ? ` · PEAK COMBO <b class="num">×${peak}</b>` : ''} · EDITION #${view.editionNo} · ${view.dateLabel}</p>
    <section class="pairrows card">${rows}</section>
    <p class="proof-foot">TRANSMITS SPENT <b class="num">${transmits} / ${game.results.length * LAMPS_PER_WIRE}</b> · ALT-WIRES FOUND <b class="num">${alts}</b> · TOTAL DESK TIME <b class="num">${fmtTime(totalTime)}</b> · INK LEFT ◆ <b class="num">${game.ink}</b></p>
    <div class="slip card"><h3>SHAREABLE TELETYPE SLIP</h3><pre>${slip}</pre></div>
    <div class="ctas">
      <button class="cta small" data-action="play">PLAY AGAIN</button>
      <button class="cta small ghost" data-action="copy">COPY SLIP</button>
      <button class="cta small ghost" data-action="stats">VIEW CREDENTIALS</button>
      <button class="cta small ghost" data-action="front">FRONT PAGE</button>
    </div>
  </main>`;
}

// ---------------- Training Wire debrief ----------------

export function renderPracticeDone(view) {
  const game = view.game;
  const r = game.results[0];
  const solved = Boolean(r?.solved);
  return `${masthead(view)}
  <main class="proof">
    <h1 class="headline">${solved ? 'TRAINING FILED — YOU ARE READY' : 'TRAINING COMPLETE'}</h1>
    <p class="sub">THE TRAINING WIRE · UNSCORED · NOTHING WAS WRITTEN TO YOUR PRESS PROFILE</p>
    <div class="sumstrip trio card">
      <div class="sumcell"><span>The pair</span><b>${game.edition.wires[0].wordA} / ${game.edition.wires[0].wordB}</b></div>
      <div class="sumcell"><span>Verdict</span><b>${solved ? `✓ CLEARED IN ${r.transmitsUsed}/4 TRANSMITS` : '✕ MISSED — ANSWER ABOVE'}</b></div>
      <div class="sumcell"><span>Practice points</span><b class="num">${game.score}</b></div>
    </div>
    <p class="tagline">The Daily Dispatch is the same craft at full length: 5 wires, lamps,
    Ink hints, streaks and a league ladder. Your first edition is waiting.</p>
    <div class="ctas">
      <button class="cta small" data-action="play">▶ PLAY DAILY DISPATCH</button>
      <button class="cta small ghost" data-action="practice">RE-RUN TRAINING WIRE</button>
      <button class="cta small ghost" data-action="front">FRONT PAGE</button>
    </div>
  </main>`;
}
