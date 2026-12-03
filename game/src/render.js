// DOM rendering for CROSSTALK: the Front Page, the Teletype Stage (play),
// the Edition Proof Sheet and the Press Credentials dossier.
//
// Every screen is built from the engine state in game.js, so what a
// screenshot shows is exactly what a player sees. Feedback is always
// position + shape + colour + a text label: rail stamps read LOCKED /
// VALID DECOY / GARBLED, zone lamps read CLEAR / 1 SWAP / 2+ SWAPS, and
// the sync gauge prints its ratio in tabular numerals.

import { HINTS, canTransmit, clearedCount, currentWire, railCounts } from './game.js';
import { ACHIEVEMENTS, LAMPS_PER_WIRE, LEAGUES, editionHeadline, leagueFor } from './scoring.js';
import { railWord } from './puzzle.js';

const STAMP = {
  LOCKED: { sym: '✓', label: 'LOCKED', cls: 'ok' },
  'VALID DECOY': { sym: '⚠', label: 'VALID DECOY', cls: 'warn' },
  GARBLED: { sym: '✕', label: 'GARBLED', cls: 'err' },
};
const ZONE = {
  CLEAR: { sym: '●', cls: 'ok' },
  '1 SWAP': { sym: '◐', cls: 'warn' },
  '2+ SWAPS': { sym: '○', cls: 'err' },
};

export function lampsHtml(used, total = 4) {
  let out = '';
  for (let i = 0; i < total; i += 1) out += `<span class="lamp ${i < total - used ? 'on' : 'off'}">●</span>`;
  return out;
}

function stepperHtml(game) {
  return game.edition.wires.map((w, i) => {
    const r = game.results[i];
    const cls = r ? (r.solved ? 'done' : 'missed') : i === game.wireIndex ? 'active' : '';
    return `<span class="dot ${cls}">${r ? (r.solved ? '●' : '✕') : i === game.wireIndex ? '◉' : '○'}</span>`;
  }).join(' ');
}

function masthead(view, title) {
  const p = view.profile;
  const league = leagueFor(p.xp);
  return `<header class="masthead">
    <button class="brand" data-action="front">CROSSTALK</button>
    <span class="issue">ISSUE #${view.editionNo} · ${view.dateLabel} · OFFLINE WIRE</span>
    <span class="chrome">
      <span class="pill gold">◆ ${view.game ? view.game.ink : 3} INK</span>
      <span class="pill">SCORE <b class="num">${view.game ? view.game.score : 0}</b></span>
      <span class="pill">🔥 <b class="num">${p.streak}</b> DAY STREAK</span>
      <span class="pill league">${league.current.name.toUpperCase()}</span>
      <button class="iconbtn" data-action="stats" title="Press Credentials">STATS</button>
      <button class="iconbtn" data-action="sound" title="Toggle sound">${view.soundOn ? 'SOUND ON' : 'SOUND OFF'}</button>
    </span>
  </header>`;
}

// ---------------- Front Page (start + how-to-play) ----------------

export function renderFront(view) {
  const p = view.profile;
  const league = leagueFor(p.xp);
  return `${masthead(view)}
  <main class="front">
    <section class="front-left">
      <h1 class="bigtitle">CROSSTALK</h1>
      <p class="tagline">The night-shift wire editor game. Two dispatches collided on one
      teletype tape — <b>unbraid them</b>.</p>
      <div class="demo card">
        <div class="demo-label">THE TWIST IN 3 SECONDS — TAPE: <span class="demo-tape"><span class="ink-a">W</span> <span class="ink-b">R</span> <span class="ink-a">I</span> <span class="ink-b">A</span> <span class="ink-a">N</span> <span class="ink-b">I</span> <span class="ink-a">D</span> <span class="ink-b">N</span></span></div>
        <div class="demo-rails">
          <div class="demo-rail a">INK RAIL → <b>W I N D</b></div>
          <div class="demo-rail b">VERMILION RAIL → <b>R A I N</b></div>
        </div>
        <p class="demo-note">Split the jammed tape onto two rails <b>without ever changing
        letter order</b>. No anagrams, no guessing grid — pure signal separation.</p>
      </div>
      <button class="cta" data-action="play">▶ PLAY DAILY DISPATCH — 5 WIRES</button>
      <button class="cta ghost" data-action="practice">▸ NEW AT THE DESK? RUN THE TRAINING WIRE FIRST</button>
      <p class="front-keys">KEYBOARD-FIRST DESK: <kbd>←</kbd><kbd>→</kbd> move along the tape ·
      <kbd>↑</kbd><kbd>↓</kbd> sort the tile · <kbd>Enter</kbd> TRANSMIT — or click a tile's top / bottom edge.</p>
      <div class="modes">
        <div class="mode card"><b>THE TRAINING WIRE — 2-MINUTE ONBOARDING</b><span>One gentle 4+4 wire with the Desk Coach at your elbow: it watches your tape and tells you the next move until your first clear. Unscored — your profile never hears about it.</span></div>
        <div class="mode card"><b>THE DAILY DISPATCH — 5 WIRES</b><span>4+4 → 5+5 → 5+6 → 5+5 + 1 static letter → 6+6 blind. One seeded edition a day; past editions wait in the Archive.</span></div>
        <div class="mode card"><b>THE INK DESK</b><span>3 hint tools — Pin Anchor · Rail Heads · Clear Line — paid in ◆ Ink, earned back on First-Strike solves.</span></div>
        <div class="mode card"><b>PRESS LEAGUE &amp; ARCHIVE</b><span>6 league tiers, daily streaks with Press Pass shields, 12 ink-stamp achievements, a 14-day replayable archive.</span></div>
      </div>
      <p class="front-meta">LEAGUE: <b>${league.current.name}</b> · <span class="num">${p.xp}</span> XP
      ${league.next ? `· next: ${league.next.name} at <span class="num">${league.next.xp}</span> XP` : '· top tier'}
      · EDITIONS FILED <span class="num">${p.editions}</span> · HOT-PRESS STREAK <span class="num">${p.hotStreak}</span></p>
    </section>
    <aside class="howto card" aria-label="How to play">
      <h2>HOW TO PLAY</h2>
      <h3>THE TWIST</h3>
      <p>Two words were riffle-shuffled onto <b>one tape</b>, each keeping its own
      left-to-right order. Lift tiles to the <span class="ink-a">Upper Ink rail</span> or drop
      them to the <span class="ink-b">Lower Vermilion rail</span> until <b>both rails read as
      real English words</b>. Rails are interchangeable — either word may ride either rail.</p>
      <h3>RULES</h3>
      <ul>
        <li>A Daily Dispatch is <b>5 wires</b>: 4+4 → 5+5 → 5+6 → 5+5 + 1 static letter → 6+6 blind.</li>
        <li>You have <b>4 Transmits</b> (Signal Lamps) per wire. TRANSMIT arms only when every tile is placed and the rail counts fit.</li>
        <li>Wire 4 hides one <b>rogue static letter</b>: exactly one tile must sit in the <b>✕ Static Clip</b> or the wire cannot clear — eject the rogue one if you can spot it.</li>
        <li><b>Rule of Player Cleverness:</b> ANY valid pair of English words that fits the tape wins — a non-canonical split earns the <b>ALT-WIRE BONUS +75</b>.</li>
        <li>After each Transmit, read the feedback: rail stamps, the 3-zone signal bar and the sync gauge (below).</li>
      </ul>
      <h3>READING FEEDBACK</h3>
      <ul>
        <li><span class="stamp ok">✓ LOCKED</span> real word · <span class="stamp warn">⚠ VALID DECOY</span> real word, but it strands the other rail · <span class="stamp err">✕ GARBLED</span> not a word.</li>
        <li>Zones: <b>● CLEAR</b> segment perfect · <b>◐ 1 SWAP</b> one tile crossed · <b>○ 2+ SWAPS</b> two or more crossed.</li>
      </ul>
      <h3>CONTROLS</h3>
      <div class="controls">
        <span><kbd>←</kbd><kbd>→</kbd> move cursor</span><span><kbd>↑</kbd>/<kbd>W</kbd> Ink rail</span>
        <span><kbd>↓</kbd>/<kbd>S</kbd> Vermilion rail</span><span><kbd>Space</kbd> cycle tile</span>
        <span><kbd>X</kbd> eject to Static Clip</span><span><kbd>Enter</kbd> TRANSMIT</span>
        <span><kbd>Tab</kbd> swap rails</span><span><kbd>U</kbd> undo</span>
        <span><kbd>R</kbd> clear unlocked</span><span><kbd>H</kbd> hint tray</span>
        <span>Mouse: click a tile's top edge for the Ink rail, bottom edge for Vermilion, middle to cycle it; click the same edge again to return it to the tape.</span>
      </div>
      <h3>SCORING &amp; INK</h3>
      <p>Base 150–400 per wire · <b>+50</b> per unused lamp · <b>+100</b> Clean Press (no Ink) ·
      <b>+75</b> Alt-Wire · <b>+50</b> Par Pace · combo +25/+50/+75/+100 for back-to-back clears.
      You carry <b>◆ Ink Credits</b> (start 3, +1 for a First-Strike solve, max 5◆): Pin Anchor 1◆ ·
      Rail Heads 1◆ · Clear Line 2◆. Undoing a hint refunds its Ink.</p>
    </aside>
  </main>`;
}

// ---------------- Desk Coach (Training Wire onboarding) ----------------

/**
 * The Desk Coach's current note, as a pure function of the wire state:
 * the same tape always earns the same advice, so the determinism test
 * can pin every step. Steps walk a first-time player from an untouched
 * tape to their first clear (or a gentle post-mortem on a miss).
 */
export function coachStep(game) {
  const w = game.wire;
  const placed = w.assignment.filter((a) => a !== null).length;
  const total = w.def.tiles.length;
  if (w.status === 'cleared') {
    return {
      title: '✓ CLEARED — THAT IS THE WHOLE GAME',
      body: 'You unbraided the tape. A Daily Dispatch is five wires exactly like this one, '
        + 'each a little longer, with Signal Lamps, Ink hints and a score on the line. '
        + 'Press FINISH TRAINING, then take the Dispatch.',
    };
  }
  if (w.status === 'missed') {
    return {
      title: 'OUT OF LAMPS — NO SHAME IN IT',
      body: `The pair was ${w.def.wordA} / ${w.def.wordB}. Watch how each word's letters keep `
        + 'their left-to-right order on the tape — that order is the only clue you ever get. '
        + 'Run the Training Wire again, or take the Dispatch and learn on the clock.',
    };
  }
  if (w.lastFeedback) {
    const left = LAMPS_PER_WIRE - w.lampsUsed;
    return {
      title: 'READ THE DESK\'S ANSWER',
      body: 'The stamps grade each rail (✓ LOCKED real word · ⚠ VALID DECOY real word that strands '
        + 'the other rail · ✕ GARBLED). The zone bar grades the tape in thirds: fix only the '
        + `crossed segments, then TRANSMIT again — ${left} lamp${left === 1 ? '' : 's'} left.`,
    };
  }
  if (canTransmit(game)) {
    return {
      title: 'STEP 3 OF 3 — TRANSMIT',
      body: 'Every tile is placed and the rail counts fit, so TRANSMIT is armed (bottom right, or Enter). '
        + 'The desk will stamp both rails and light the zone bar — that feedback is how you close in.',
    };
  }
  if (placed > 0) {
    return {
      title: 'STEP 2 OF 3 — KEEP SORTING',
      body: `${placed} of ${total} tiles placed. Tiles you are unsure of can wait on the tape; `
        + 'start from letters that can only belong to one word. TRANSMIT arms only when every '
        + 'tile rides a rail and the counts fit.',
    };
  }
  return {
    title: 'STEP 1 OF 3 — MEET THE TAPE',
    body: `Two words — ${w.def.lenA} and ${w.def.lenB} letters — were riffle-shuffled onto this one tape, `
      + 'each keeping its own left-to-right order. Click a tile\'s TOP edge to lift it to the Ink rail, '
      + 'its BOTTOM edge for the Vermilion rail (arrow keys work too). Sort every tile, then TRANSMIT.',
  };
}

/** Progress dots for the coach's three steps: the step titles already
 *  carry "STEP n OF 3", so the dots are read straight off the title —
 *  feedback and post-mortem notes sit past step 3, so they show full. */
function coachDots(title) {
  const m = /STEP (\d) OF 3/.exec(title);
  const n = m ? Number(m[1]) : 3;
  return '●'.repeat(n) + '○'.repeat(3 - n);
}

function coachHtml(view) {
  const step = coachStep(view.game);
  return `<section class="coach card" aria-label="Desk Coach">
    <span class="coach-tag">DESK COACH</span>
    <div><b>${step.title}</b><span class="coach-dots" aria-hidden="true">${coachDots(step.title)}</span><p>${step.body}</p></div>
  </section>`;
}

/**
 * Why TRANSMIT is still dark, in plain language — a pure function of
 * the wire state, mirroring canTransmit's own conditions. Returns null
 * whenever the button is armed, the wire is resolved, or tiles are
 * still riding the tape (the SORTED readout already covers that case):
 * the note appears only for the two silent blockers a first-timer
 * cannot see — the rogue static letter and the rail counts.
 */
export function transmitBlocker(game) {
  const w = currentWire(game);
  if (!w || w.status !== 'playing' || canTransmit(game)) return null;
  const counts = railCounts(game);
  if (counts.free > 0) return null;
  if (w.def.hasStatic && counts.x !== 1) {
    return 'TRANSMIT NEEDS EXACTLY ONE TILE IN THE ✕ STATIC CLIP — THE ROGUE LETTER RIDES THERE, NOT ON A RAIL';
  }
  return `RAILS MUST READ ${w.def.lenA} + ${w.def.lenB} LETTERS — NOW ${counts.a} + ${counts.b}: RE-SORT A TILE OR SWAP RAILS ⇅`;
}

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

// ---------------- Play screen ----------------

function railPreview(w, rail, label, stamp, fb) {
  const word = railWord(w.def.tiles, w.assignment, rail);
  // The rails are interchangeable, so on an asymmetric wire the longer
  // word may ride either rail. Targets are decided from BOTH rails
  // together: if either rail already holds more letters than its
  // canonical length, the pair is riding swapped and both targets swap —
  // otherwise a 5-letter word on the 6-rail would still claim "/6" and
  // draw a phantom empty slot.
  const wordA = railWord(w.def.tiles, w.assignment, 'A');
  const wordB = railWord(w.def.tiles, w.assignment, 'B');
  const ridingSwapped = wordA.length > w.def.lenA || wordB.length > w.def.lenB;
  const target = rail === 'A'
    ? (ridingSwapped ? w.def.lenB : w.def.lenA)
    : (ridingSwapped ? w.def.lenA : w.def.lenB);
  const boxes = [];
  const shown = Math.max(target, word.length);
  for (let i = 0; i < shown; i += 1) {
    boxes.push(`<span class="slot ${i < word.length ? 'filled' : ''}">${i < word.length ? word[i] : '_'}</span>`);
  }
  const s = stamp ? STAMP[stamp] : null;
  // A stamp describes the word the last TRANSMIT read, not the letters
  // being rebuilt now: once the rail's letters differ from that word, the
  // stamp is marked as the last transmit's verdict instead of posing as a
  // judgement on the partial word.
  const fbWord = fb ? (rail === 'A' ? fb.wordA : fb.wordB) : null;
  const stale = Boolean(fb && word !== fbWord);
  return `<div class="rail rail-${rail.toLowerCase()}">
    <span class="rail-label">TRACK ${rail} — ${label}</span>
    <span class="slots">${boxes.join('')}</span>
    <span class="rail-count num">${word.length}/${target}</span>
    ${s ? `<span class="stamp ${s.cls}${stale ? ' stale' : ''}">${stale ? `LAST #${w.lampsUsed}: ` : ''}${s.sym} ${s.label}</span>` : '<span class="stamp ghost">AWAITING TRANSMIT</span>'}
  </div>`;
}

function tapeHtml(w) {
  // Dashed separators mark the same three segments the feedback bar
  // reports as SEG 1 / SEG 2 / SEG 3, so a player can see which segment a
  // zone verdict is talking about.
  const segSize = Math.ceil(w.def.tiles.length / 3);
  const tiles = w.def.tiles.map((t, i) => {
    const a = w.assignment[i];
    const cls = a === 'A' ? 'up' : a === 'B' ? 'down' : a === 'X' ? 'ejected' : 'flat';
    const ghost = a === 'A' ? '▲' : a === 'B' ? '▼' : a === 'X' ? '✕' : '·';
    const sep = i > 0 && i % segSize === 0 ? '<span class="seg-sep" aria-hidden="true"></span>' : '';
    return `${sep}<button class="tile ${cls} ${i === w.cursor ? 'cursor' : ''} ${w.pinned[i] ? 'pinned' : ''}"
      data-action="tile" data-index="${i}" aria-label="tile ${t.ch} position ${i + 1}">
      <span class="ghost">${ghost}</span><span class="ch">${t.ch}</span>${w.pinned[i] ? '<span class="rivet">◆</span>' : ''}
    </button>`;
  }).join('');
  return `<div class="tape"><div class="perf">${'■'.repeat(46)}</div>
    <div class="tiles">${tiles}</div><div class="perf">${'■'.repeat(46)}</div></div>`;
}

export function renderPlay(view) {
  const game = view.game;
  const w = currentWire(game);
  const fb = w.lastFeedback;
  const counts = railCounts(game);
  const zones = fb ? fb.zones.map((z, i) => {
    const m = ZONE[z];
    return `<span class="zone ${m.cls}">SEG ${i + 1} ${m.sym} ${z}</span>`;
  }).join('') : '<span class="zone">SEG 1 — NO TRANSMIT YET</span><span class="zone">SEG 2 —</span><span class="zone">SEG 3 —</span>';
  const syncPips = fb ? '█'.repeat(fb.sync) + '░'.repeat(Math.max(0, fb.scored - fb.sync)) : '░'.repeat(w.def.tiles.filter((t) => t.rail !== 'X').length);
  const log = w.log.length ? w.log.map((r) => `<div class="receipt">#${r.n}&nbsp; ${r.wordA} / ${r.wordB} · <span class="num">${r.sync}/${r.scored}</span> SYNC · ${r.zones.map((z) => ZONE[z].sym).join(' ')} ${r.zones.join(' · ')}${r.solved ? ' · ✓ CLEARED' : ''}</div>`).join('')
    : '<div class="receipt muted">No transmissions yet — place every tile, then press TRANSMIT.</div>';
  const resolved = w.status !== 'playing';
  const result = game.results[game.results.length - 1];
  const banner = resolved && result ? `<div class="banner ${result.solved ? 'win' : 'lose'}">
      <b>${result.solved ? `✓ WIRE ${w.def.number} CLEARED — ${result.playedA} / ${result.playedB}` : `✕ WIRE ${w.def.number} MISSED — ANSWER: ${w.def.wordA} / ${w.def.wordB}`}</b>
      ${result.altWire ? '<span class="stamp gold">★ ALT-WIRE BONUS +75 — your split beat the pressroom!</span>' : ''}
      <span class="breakdown">${result.lines.map(([k, v]) => `<span class="${k.startsWith('Combo') ? 'combo-line' : ''}">${k} <b class="num">+${v}</b></span>`).join(' · ')}</span>
      <button class="cta small" data-action="next">${view.practice ? 'FINISH TRAINING →' : game.wireIndex + 1 >= game.edition.wires.length ? 'SEE PROOF SHEET ↵' : 'NEXT WIRE →'}</button>
    </div>` : '';
  const hintTray = view.hintOpen ? `<div class="hints">${HINTS.map((h) => `
      <button class="hint card" data-action="hint" data-hint="${h.id}" ${game.ink < h.cost ? 'disabled' : ''}>
      <b>${h.name} — ${h.cost}◆</b><span>${h.blurb}</span></button>`).join('')}</div>` : '';
  const comboPill = !resolved && game.combo >= 1
    ? `<span class="pill combo${game.combo >= 2 ? ' hot' : ''}" title="Back-to-back clears pay a combo bonus">COMBO ×${game.combo + 1} — NEXT CLEAR +${game.combo * 25}</span>` : '';
  const blocker = resolved ? null : transmitBlocker(game);
  const lastLamp = !resolved && LAMPS_PER_WIRE - w.lampsUsed === 1;
  return `${masthead(view)}
  <main class="play">
    ${view.practice ? coachHtml(view) : ''}
    <div class="wirestrip">
      <span class="stepper">${stepperHtml(game)}</span>
      <b>WIRE ${w.def.number} OF ${game.edition.wires.length}</b>
      ${w.def.blind ? '<span class="stamp err">BLIND WIRE — NO CLUE</span>' : `<span class="pill">DESK BEAT: ${w.def.beat.toUpperCase()}</span>`}
      ${comboPill}
      <span class="targets">RAILS TAKE <b class="num">${w.def.lenA} + ${w.def.lenB}</b> LETTERS${w.def.hasStatic ? ' + 1 STATIC ✕' : ''}</span>
      <span class="sorted">SORTED <b class="num">${counts.a + counts.b + counts.x}/${w.def.tiles.length}</b> TILES</span>
      <span class="lamps${lastLamp ? ' urgent' : ''}">SIGNALS ${lampsHtml(w.lampsUsed)}${lastLamp ? '<span class="lamp-note">LAST LAMP</span>' : ''}</span>
      <span class="timer num">⏱ ${String(Math.floor(w.elapsed / 60)).padStart(2, '0')}:${String(w.elapsed % 60).padStart(2, '0')} / PAR ${w.def.parSeconds}s</span>
    </div>
    <section class="stage card">
      ${railPreview(w, 'A', 'INK', fb?.stampA, fb)}
      ${tapeHtml(w)}
      ${railPreview(w, 'B', 'VERMILION', fb?.stampB, fb)}
      ${w.def.hasStatic ? `<div class="clip" data-action="eject" title="Click to eject the cursor tile">✕ STATIC CLIP: ${counts.x}/1 EJECTED — the rogue letter rides here, not on a rail. (Click to eject the cursor tile.)</div>` : ''}
      <div class="feedback"><span class="zones">${fb ? `<span class="zone label">TRANSMIT #${w.lampsUsed} →</span>` : ''}${zones}</span>
        <span class="sync">${fb ? 'LAST SYNC' : 'SYNC'} [<span class="pips">${syncPips}</span>] <b class="num">${fb ? `${fb.sync} / ${fb.scored}` : '—'}</b> IN SYNC</span></div>
    </section>
    ${banner}
    <div class="dock">
      <button data-action="undo">UNDO (U)</button>
      <button data-action="swap">SWAP RAILS ⇅ (Tab)</button>
      <button data-action="clear">CLEAR (R)</button>
      <button data-action="hints">HINT TRAY (H) — ◆ ${game.ink}</button>
      ${blocker ? `<span class="armnote">⚠ ${blocker}</span>` : ''}
      <button class="transmit" data-action="transmit" ${canTransmit(game) ? '' : 'disabled'}>TRANSMIT ↵</button>
    </div>
    ${hintTray}
    <section class="log card"><h3>TRANSMISSION LOG — WIRE ${w.def.number}</h3>${log}</section>
    <p class="rulesline">RULES: split the tape onto 2 rails — letter order never changes · ↑ Ink · ↓ Vermilion · X ejects static · Enter = TRANSMIT · mouse: click a tile's top/bottom edge for a rail, middle to cycle · any two real words win (+75 if not the intended pair).</p>
  </main>`;
}

// ---------------- Proof sheet ----------------

export function renderProof(view) {
  const game = view.game;
  const cleared = clearedCount(game);
  const league = leagueFor(view.profile.xp);
  const peak = peakCombo(game.results);
  const topPoints = Math.max(-1, ...game.results.filter((r) => r.solved).map((r) => r.points));
  const topIdx = game.results.findIndex((r) => r.solved && r.points === topPoints);
  const rows = game.results.map((r, i) => `<tr${i === topIdx ? ' class="topwire"' : ''}>
      <td class="num">W${i + 1}</td><td><b>${r.solved ? r.playedA : r.wire.wordA}</b> / <b>${r.solved ? r.playedB : r.wire.wordB}</b>${r.altWire ? ' <span class="stamp gold">★ ALT-WIRE +75</span>' : ''}${i === topIdx ? ' <span class="stamp gold">★ TOP WIRE</span>' : ''}${r.altWire ? ` <small>(press pair: ${r.wire.wordA} / ${r.wire.wordB})</small>` : ''}</td>
      <td>${r.wire.blind ? 'Blind' : r.wire.beat}</td>
      <td class="num">${r.solved ? `${r.transmitsUsed}/4 transmits` : 'missed'}</td>
      <td class="num pts"><b>${r.points}</b> pts</td></tr>`).join('');
  const slip = `CROSSTALK #${view.editionNo} · ${cleared}/5 · ${game.score} pts · Streak 🔥${view.profile.streak}\n${game.results.map((r, i) => `W${i + 1} ${r.solved ? '●'.repeat(4 - r.transmitsUsed) + '○'.repeat(r.transmitsUsed) : '✕✕✕✕'}${r.altWire ? ' ★' : ''}`).join('  ')}`;
  return `${masthead(view)}
  <main class="proof">
    <h1 class="headline">${editionHeadline(cleared)}</h1>
    <p class="sub">EDITION #${view.editionNo} · ${view.dateLabel} · TOTAL <b class="num">${game.score}</b> PTS · INK LEFT ◆ ${game.ink}${peak >= 2 ? ` · PEAK COMBO <b class="num">×${peak}</b>` : ''}</p>
    <table class="prooftable"><thead><tr><th>Wire</th><th>Unbraided pair</th><th>Desk Beat</th><th>Transmits</th><th class="pts">Points</th></tr></thead>
    <tbody>${rows}</tbody></table>
    ${proofSummaryHtml(game)}
    <div class="xpbar card"><b>PRESS LEAGUE — ${league.current.name.toUpperCase()}</b>
      <div class="bar"><div class="fill" style="width:${Math.round(league.progress * 100)}%"></div></div>
      <span class="num">${view.profile.xp} XP</span>${league.next ? ` · next tier ${league.next.name} at <span class="num">${league.next.xp}</span> XP` : ' · highest tier reached'}</div>
    <div class="slip card"><h3>SHAREABLE TELETYPE SLIP</h3><pre>${slip}</pre></div>
    <div class="ctas">
      <button class="cta small" data-action="play">PLAY AGAIN</button>
      <button class="cta small ghost" data-action="copy">COPY SLIP</button>
      <button class="cta small ghost" data-action="stats">VIEW CREDENTIALS</button>
      <button class="cta small ghost" data-action="front">FRONT PAGE</button>
    </div>
  </main>`;
}

/** Edition summary strip: the whole Dispatch at a glance, all derived
 *  from the recorded wire results — no new state, no new numbers. */
function proofSummaryHtml(game) {
  const rs = game.results;
  const transmits = rs.reduce((n, r) => n + r.transmitsUsed, 0);
  const alts = rs.filter((r) => r.altWire).length;
  const solved = rs.filter((r) => r.solved);
  const fastest = solved.length ? Math.min(...solved.map((r) => r.elapsed)) : null;
  const totalTime = rs.reduce((n, r) => n + r.elapsed, 0);
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const cells = [
    ['Transmits spent', `${transmits} / ${rs.length * LAMPS_PER_WIRE}`],
    ['Alt-Wires found', alts],
    ['Fastest clear', fastest === null ? '—' : fmt(fastest)],
    ['Total desk time', fmt(totalTime)],
  ].map(([k, v]) => `<div class="sumcell"><span>${k}</span><b class="num">${v}</b></div>`).join('');
  return `<div class="sumstrip card">${cells}</div>`;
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

// ---------------- Stats / credentials dossier ----------------

export function renderStats(view) {
  const p = view.profile;
  const league = leagueFor(p.xp);
  const solvePct = p.wiresPlayed ? Math.round((p.wiresCleared / p.wiresPlayed) * 100) : 0;
  const kpis = [
    ['Editions Filed', p.editions], ['Wire Solve %', `${solvePct}%`], ['Daily Streak', `${p.streak} days`],
    ['Best Hot-Press', `${p.bestHotStreak} days`], ['Alt-Wires Found', p.altWires], ['Lifetime Score', p.lifetimeScore],
  ].map(([k, v]) => `<div class="kpi card"><span>${k}</span><b class="num">${v}</b></div>`).join('');
  const ladder = LEAGUES.map((l) => `<span class="rung ${p.xp >= l.xp ? 'reached' : ''} ${league.current.name === l.name ? 'current' : ''}">${l.name}<small class="num">${l.xp} XP</small></span>`).join('<span class="arrow">→</span>');
  const maxDist = Math.max(1, ...p.transmitDist);
  const distLabels = ['1 transmit', '2 transmits', '3 transmits', '4 transmits', 'Missed'];
  const dist = p.transmitDist.map((n, i) => `<div class="distrow"><span>${distLabels[i]}</span><span class="bar sm"><span class="fill" style="width:${Math.round((n / maxDist) * 100)}%"></span></span><b class="num">${n}</b></div>`).join('');
  // The archive shows the last 14 calendar days ending today; every day —
  // filed or not — is a button that loads that date's seeded Dispatch.
  const anchor = view.todayISO || Object.keys(p.archive).sort().pop() || null;
  const archiveDays = [];
  if (anchor) {
    const [ay, am, ad] = anchor.split('-').map(Number);
    for (let back = 13; back >= 0; back -= 1) {
      const dt = new Date(Date.UTC(ay, am - 1, ad) - back * 86400000);
      const iso = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
      archiveDays.push(iso);
    }
  }
  const archive = archiveDays.length ? archiveDays.map((d) => {
    const c = p.archive[d];
    const cls = c === undefined ? 'unfiled' : c === 5 ? 'gold' : c >= 3 ? 'ok' : 'low';
    return `<button class="day ${cls}" data-action="replay" data-date="${d}" title="Play the ${d} Dispatch">${d.slice(5)}<b class="num">${c === undefined ? '—' : `${c}/5`}</b></button>`;
  }).join('') : '<span class="day">No editions filed yet — play today\'s Dispatch.</span>';
  const wall = ACHIEVEMENTS.map((a) => {
    const got = p.achievements[a.id];
    return `<div class="badge ${got ? 'unlocked' : 'locked'}"><b>${got ? '◆' : '◇'} ${a.name}</b><span>${a.rule}</span><small>${got ? `Earned ${got}` : 'Locked'}</small></div>`;
  }).join('');
  return `${masthead(view)}
  <main class="stats">
    <h1 class="headline sm">PRESS CREDENTIALS — DOSSIER</h1>
    <div class="kpis">${kpis}</div>
    <section class="card block"><h3>PRESS LEAGUE LADDER — YOU ARE ${league.current.name.toUpperCase()} (${p.xp} XP) · PRESS PASSES HELD: ${p.pressPasses}</h3>
      <div class="ladder">${ladder}</div>
      <div class="bar"><div class="fill" style="width:${Math.round(league.progress * 100)}%"></div></div></section>
    <div class="twocol">
      <section class="card block"><h3>TRANSMIT DISTRIBUTION</h3>${dist}</section>
      <section class="card block"><h3>14-DAY EDITION ARCHIVE — CLICK A DAY TO PLAY ITS SEEDED DISPATCH</h3>
        <div class="archive">${archive}</div></section>
    </div>
    <section class="card block"><h3>ACHIEVEMENTS WALL — INK STAMPS</h3><div class="wall">${wall}</div></section>
    <div class="ctas"><button class="cta small" data-action="front">FRONT PAGE</button>
    <button class="cta small ghost" data-action="play">PLAY DAILY DISPATCH</button></div>
  </main>`;
}
