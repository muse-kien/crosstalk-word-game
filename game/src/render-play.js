// The CROSSTALK Teletype Stage (the play screen).
//
// The stage is a column-locked loom: every tape letter owns one column
// for the whole wire. A sorted tile leaves a punched ghost in its tape
// cell and appears on its rail in the SAME column, joined by a vertical
// routing tick — so the screenshots prove letter order never changes,
// and each rail's end-readout spells the word that rail currently
// holds, graded live (✓ VALID WORD / ✕ NOT A WORD after a Transmit).
// Everything here is a pure function of the engine state in wire-session.js.

import { HINTS, canTransmit, currentWire, railCounts } from './wire-session.js';
import { LAMPS_PER_WIRE } from './scoring.js';
import { railWord } from './puzzle.js';
import { isWord } from './wordbank.js';
import { masthead } from './render-front.js';

const ZONE = {
  CLEAR: { sym: '●', cls: 'ok', label: 'CLEAR' },
  '1 SWAP': { sym: '◐', cls: 'warn', label: '1 SWAP NEEDED' },
  '2+ SWAPS': { sym: '○', cls: 'err', label: '2+ SWAPS — RE-SORT' },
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
      body: 'The readouts grade each rail (✓ VALID WORD · ✕ NOT A WORD), and a real word that '
        + 'strands the other rail is a decoy — the pair only wins together. The zone bar grades '
        + `the tape in thirds: fix only the crossed segments, then TRANSMIT again — ${left} lamp${left === 1 ? '' : 's'} left.`,
    };
  }
  if (canTransmit(game)) {
    return {
      title: 'STEP 3 OF 3 — TRANSMIT',
      body: 'Every tile is placed and the rail counts fit, so TRANSMIT is armed (bottom right, or Enter). '
        + 'The desk will grade both readouts and light the zone bar — that feedback is how you close in.',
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

// ---------------- The column-locked loom ----------------

/**
 * One rail's end-readout, derived live from the assignment: the word
 * the rail currently spells and its state — 'valid' when those letters
 * already form a real word, 'garbled' only when the last TRANSMIT read
 * exactly this word and rejected it, 'building' otherwise.
 */
export function railReadout(w, rail) {
  const word = railWord(w.def.tiles, w.assignment, rail);
  const fb = w.lastFeedback;
  const fbWord = fb ? (rail === 'A' ? fb.wordA : fb.wordB) : null;
  const fbValid = fb ? (rail === 'A' ? fb.validA : fb.validB) : null;
  let state = 'building';
  if (word.length === 0) state = 'empty';
  else if (fb && fbWord === word && !fbValid) state = 'garbled';
  else if (isWord(word)) state = 'valid';
  return { word, state };
}

function readoutHtml(w, rail, label, counts) {
  const r = railReadout(w, rail);
  const platen = counts.free > 0 && r.state !== 'valid' ? '<span class="platen"></span>' : '';
  const seal = r.state === 'valid' ? '<span class="seal ok">✓</span>'
    : r.state === 'garbled' ? '<span class="seal err">✕</span>' : '';
  const note = r.state === 'garbled' ? '<span class="readnote">NOT A WORD</span>' : '';
  return `<div class="readout r${rail.toLowerCase()} ${r.state}">
    <span class="readlabel">${label}</span>
    <span class="readword">${r.word}${platen}</span>
    ${seal}${note}
  </div>`;
}

function loomHtml(w) {
  const n = w.def.tiles.length;
  const pitch = n <= 10 ? 80 : 72;
  const tile = pitch - 16;
  const segSize = Math.ceil(n / 3);
  const sel = (i) => (i === w.cursor && w.status === 'playing' ? ' sel' : '');
  const railCells = (rail) => w.def.tiles.map((t, i) => `<span class="cell${sel(i)}">${w.assignment[i] === rail
    ? `<span class="railtile ${rail === 'A' ? 'ta' : 'tb'}">${t.ch}</span>` : '<span class="railtick"></span>'}</span>`).join('');
  const trackCells = (rail) => w.def.tiles.map((t, i) => `<span class="cell${sel(i)}">${w.assignment[i] === rail
    ? `<span class="tick ${rail === 'A' ? 'up' : 'down'}${i === w.cursor && w.status === 'playing' ? ' hot' : ''}">${rail === 'A' ? '▲' : '▼'}</span>` : ''}</span>`).join('');
  const tapeCells = w.def.tiles.map((t, i) => {
    const a = w.assignment[i];
    const sep = i > 0 && i % segSize === 0 ? ' segstart' : '';
    if (a === 'X') {
      return `<span class="cell${sel(i)}${sep}"><button class="ghostcell struck" data-action="tile" data-index="${i}" aria-label="tile ${t.ch} position ${i + 1}, held in the Static Clip"><span class="ghostch">${t.ch}</span><span class="xbadge">×</span></button></span>`;
    }
    if (a) {
      return `<span class="cell${sel(i)}${sep}"><button class="ghostcell" data-action="tile" data-index="${i}" aria-label="tile ${t.ch} position ${i + 1}, sorted to the ${a === 'A' ? 'Ink' : 'Vermilion'} rail"><span class="ghostch">${t.ch}</span></button></span>`;
    }
    return `<span class="cell${sel(i)}${sep}"><button class="tile ${i === w.cursor ? 'cursor' : ''} ${w.pinned[i] ? 'pinned' : ''}" data-action="tile" data-index="${i}" aria-label="tile ${t.ch} position ${i + 1}"><span class="ch">${t.ch}</span>${w.pinned[i] ? '<span class="rivet">◆</span>' : ''}</button></span>`;
  }).join('');
  return `<div class="loom" style="--pitch:${pitch}px;--tile:${tile}px">
    <div class="lrow railrow">${railCells('A')}</div>
    <div class="lrow trackrow">${trackCells('A')}</div>
    <div class="perf">${'■'.repeat(46)}</div>
    <div class="lrow taperow">${tapeCells}</div>
    <div class="perf">${'■'.repeat(46)}</div>
    <div class="lrow trackrow">${trackCells('B')}</div>
    <div class="lrow railrow">${railCells('B')}</div>
  </div>`;
}

function sidecolHtml(w, counts, result) {
  let clip = '';
  if (w.def.hasStatic) {
    const xi = w.assignment.findIndex((a) => a === 'X');
    clip = `<button class="clipdock" data-action="eject" title="Click to eject the cursor tile">
      <span class="cliplabel">✕ STATIC CLIP</span>
      <span class="clipcount num">${counts.x}/1</span>
      ${xi >= 0 ? `<span class="cliptile">${w.def.tiles[xi].ch}</span>` : '<span class="clipempty">EJECT 1</span>'}
    </button>`;
  }
  // The ALT-WIRE stamp docks in the side column, over no letter: the
  // solved board stays fully readable beneath it.
  const altStamp = result?.solved && result.altWire
    ? '<div class="altstamp">★ +75 ALT-WIRE PAIR</div>' : '';
  return `<div class="sidecol">
    ${readoutHtml(w, 'A', 'UPPER INK', counts)}
    <div class="sidemid">${clip}${altStamp}</div>
    ${readoutHtml(w, 'B', 'LOWER VERMILION', counts)}
  </div>`;
}

function telemetryHtml(w, counts) {
  const total = w.def.tiles.length;
  const sorted = counts.a + counts.b + counts.x;
  const pct = (n) => Math.round((n / total) * 100);
  const tapeClear = counts.free === 0 && (!w.def.hasStatic || counts.x === 1);
  const pairValid = railReadout(w, 'A').state === 'valid' && railReadout(w, 'B').state === 'valid';
  return `<div class="telemetry">
    <span class="zonebar"><span class="zb-a" style="width:${pct(counts.a)}%"></span><span class="zb-t" style="width:${pct(counts.free + counts.x)}%"></span><span class="zb-b" style="width:${pct(counts.b)}%"></span></span>
    <span class="sorted num">${sorted} / ${total} SORTED</span>
    <span class="tlamp${tapeClear ? ' lit' : ''}">${tapeClear ? '●' : '○'} TAPE CLEAR</span>
    <span class="tlamp${pairValid ? ' lit ink' : ''}">${pairValid ? '●' : '○'} PAIR VALID</span>
  </div>`;
}

/**
 * The Wire-4 callout slot under the strapline; empty on other wires.
 * Once a tile sits in the Clip the line names THAT tile — the letter
 * the player actually clipped — never the canonical rogue letter,
 * which would hand out the answer for free (and contradict the Clip
 * dock whenever the player clipped a different tile).
 */
export function contextLine(w, counts) {
  if (w.status !== 'playing' || !w.def.hasStatic) return '';
  if (counts.x === 1) {
    const ci = w.assignment.findIndex((a) => a === 'X');
    return `WIRE 4 INTERFERENCE — STATIC CLIP: TILE '${w.def.tiles[ci].ch}' HELD OUT OF PLAY (1/1)`;
  }
  return 'WIRE 4 INTERFERENCE — ONE ROGUE LETTER IS JAMMING THE TAPE — CLIP IT WITH [X]';
}

export function renderPlay(view) {
  const game = view.game;
  const w = currentWire(game);
  const fb = w.lastFeedback;
  const counts = railCounts(game);
  const zones = fb ? fb.zones.map((z, i) => {
    const m = ZONE[z];
    return `<span class="zone ${m.cls}">SEG ${i + 1} ${m.sym} ${m.label}</span>`;
  }).join('') : '<span class="zone">SEG 1 — NO TRANSMIT YET</span><span class="zone">SEG 2 —</span><span class="zone">SEG 3 —</span>';
  const syncPips = fb ? '█'.repeat(fb.sync) + '░'.repeat(Math.max(0, fb.scored - fb.sync)) : '░'.repeat(w.def.tiles.filter((t) => t.rail !== 'X').length);
  const log = w.log.length ? w.log.map((r) => `<div class="receipt">#${r.n}&nbsp; ${r.wordA} / ${r.wordB} · <span class="num">${r.sync}/${r.scored}</span> SYNC · ${r.zones.map((z) => ZONE[z].sym).join(' ')} ${r.zones.map((z) => ZONE[z].label).join(' · ')}${r.solved ? ' · ✓ CLEARED' : ''}</div>`).join('')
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
  const ctx = contextLine(w, counts);
  return `${masthead(view, { slim: true })}
  <main class="play">
    ${view.practice ? coachHtml(view) : ''}
    <div class="wirestrip">
      <span class="stepper">${stepperHtml(game)}</span>
      <b>WIRE ${w.def.number} OF ${game.edition.wires.length}</b>
      ${w.def.blind ? '<span class="stamp err">BLIND WIRE — NO CLUE</span>' : `<span class="pill">DESK BEAT: ${w.def.beat.toUpperCase()}</span>`}
      ${comboPill}
      <span class="targets">RAILS TAKE <b class="num">${w.def.lenA} + ${w.def.lenB}</b> LETTERS${w.def.hasStatic ? ' + 1 STATIC ✕' : ''}</span>
      <span class="lamps${lastLamp ? ' urgent' : ''}">SIGNALS ${lampsHtml(w.lampsUsed)}${lastLamp ? '<span class="lamp-note">LAST LAMP</span>' : ''}</span>
      <span class="timer num">⏱ ${String(Math.floor(w.elapsed / 60)).padStart(2, '0')}:${String(w.elapsed % 60).padStart(2, '0')} / PAR ${w.def.parSeconds}s</span>
    </div>
    <p class="strapline">UNBRAID ONE TAPE INTO TWO WORDS — LETTER ORDER NEVER CHANGES — ANY 2 WORDS WIN</p>
    <p class="contextline">${ctx || '&nbsp;'}</p>
    <section class="stage card">
      <div class="stage-main">
        ${loomHtml(w)}
        ${sidecolHtml(w, counts, resolved ? result : null)}
      </div>
      ${telemetryHtml(w, counts)}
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
    <p class="keycaps"><span><kbd>←</kbd><kbd>→</kbd> SELECT TILE</span> · <span><kbd>↑</kbd> LIFT TO UPPER</span> · <span><kbd>↓</kbd> DROP TO LOWER</span>${w.def.hasStatic ? ' · <span><kbd>X</kbd> CLIP STATIC</span>' : ''} · <span><kbd>ENTER</kbd> TRANSMIT</span> · <span class="kc-win">ANY 2 REAL WORDS WIN</span></p>
  </main>`;
}
