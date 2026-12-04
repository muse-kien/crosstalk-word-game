// The CROSSTALK Front Page (start + how-to-play) and the masthead every
// screen shares. The front page is the game's own rulebook: the twist,
// the rules, the controls and the scoring all live here in the app, and
// the play stage's strapline + keycap strip repeat the one-line version.

import { leagueFor } from './scoring.js';

/** 3025 -> "3,025", by hand so the figure is identical everywhere
 *  (toLocaleString would make the render depend on the host locale). */
export function fmtNum(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * The shared masthead. On the play stage it renders slim (Ink, score,
 * sound): streaks, league and profile chrome stay off the board, where
 * every pixel belongs to the wire being played.
 */
export function masthead(view, { slim = false } = {}) {
  const p = view.profile;
  const league = leagueFor(p.xp);
  return `<header class="masthead">
    <button class="brand" data-action="front">CROSSTALK</button>
    <span class="issue">ISSUE #${view.editionNo} · ${view.dateLabel} · OFFLINE WIRE</span>
    <span class="chrome">
      <span class="pill gold">◆ ${view.game ? view.game.ink : 3} INK</span>
      <span class="pill">SCORE <b class="num">${fmtNum(view.game ? view.game.score : 0)}</b></span>
      ${slim ? '' : `<span class="pill">🔥 <b class="num">${p.streak}</b> DAY STREAK</span>
      <span class="pill league">${league.current.name.toUpperCase()}</span>
      <button class="iconbtn" data-action="stats" title="Press Credentials">STATS</button>`}
      <button class="iconbtn" data-action="sound" title="Toggle sound">${view.soundOn ? 'SOUND ON' : 'SOUND OFF'}</button>
    </span>
  </header>`;
}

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
        <li>After each Transmit, read the feedback: the rail readouts, the 3-zone signal bar and the sync gauge (below).</li>
      </ul>
      <h3>READING FEEDBACK</h3>
      <ul>
        <li>Each rail's readout grades the word it currently spells, live: <span class="stamp ok">✓ VALID WORD</span> a real word · <span class="stamp err">✕ NOT A WORD</span> after a Transmit reads it so. A real word that strands the other rail is a <b>decoy</b> — the pair only wins together.</li>
        <li>Zones: <b>● CLEAR</b> segment perfect · <b>◐ 1 SWAP NEEDED</b> one tile crossed · <b>○ 2+ SWAPS — RE-SORT</b> two or more crossed.</li>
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
      Rail Heads 1◆ · Clear Line 2◆. A hint is a commit point — spent Ink never comes back, so a hint cannot be undone.</p>
    </aside>
  </main>`;
}
