// The CROSSTALK Press Credentials dossier (the stats screen): career
// KPIs, the Press League ladder, the transmit distribution, the 14-day
// edition archive and the achievements wall — all read off the
// persistent press profile in wire-session.js.

import { ACHIEVEMENTS, LEAGUES, leagueFor } from './scoring.js';
import { masthead } from './render-front.js';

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
