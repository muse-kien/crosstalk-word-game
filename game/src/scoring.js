// Scoring, Press Leagues and achievements for CROSSTALK.
//
// Everything here is a pure function of the wire result, so the proof
// sheet, the stats dossier and the determinism test all agree on the
// numbers. Points follow the printed rules on the how-to-play panel:
// base wire value, +50 per unused Signal Lamp, +100 Clean Press (no Ink
// spent), +75 ALT-WIRE bonus, +50 Par Pace, plus a consecutive-clear
// combo inside one Daily Dispatch.

export const LAMPS_PER_WIRE = 4;

export function scoreWire(wire, result) {
  if (!result.solved) return { total: 0, lines: [['Missed wire', 0]] };
  const lines = [['Base wire value', wire.basePoints]];
  const unused = LAMPS_PER_WIRE - result.transmitsUsed;
  if (unused > 0) lines.push([`Transmit efficiency (${unused} lamp${unused === 1 ? '' : 's'} left)`, unused * 50]);
  if (result.inkUsed === 0) lines.push(['Clean Press (no Ink spent)', 100]);
  if (result.altWire) lines.push(['ALT-WIRE bonus (your own valid split)', 75]);
  if (result.elapsedSeconds <= wire.parSeconds) lines.push([`Par Pace (≤ ${wire.parSeconds}s)`, 50]);
  if (result.comboIndex >= 2) lines.push([`Combo x${result.comboIndex} (wires in a row)`, (result.comboIndex - 1) * 25]);
  return { total: lines.reduce((sum, [, pts]) => sum + pts, 0), lines };
}

/** The six Press League tiers, by career XP (= lifetime points). */
export const LEAGUES = [
  { name: 'Copy Desk', xp: 0 },
  { name: 'Wire Runner', xp: 1500 },
  { name: 'Linotype Op', xp: 4500 },
  { name: 'City Editor', xp: 10000 },
  { name: 'Managing Ed.', xp: 20000 },
  { name: 'Master Proof', xp: 35000 },
];

export function leagueFor(xp) {
  let current = LEAGUES[0];
  let next = null;
  for (let i = 0; i < LEAGUES.length; i += 1) {
    if (xp >= LEAGUES[i].xp) { current = LEAGUES[i]; next = LEAGUES[i + 1] ?? null; }
  }
  const span = next ? next.xp - current.xp : 1;
  const progress = next ? Math.min(1, (xp - current.xp) / span) : 1;
  return { current, next, progress };
}

/** The twelve editorial ink-stamp achievements, in wall order. */
export const ACHIEVEMENTS = [
  { id: 'first-wire', name: 'First Wire', rule: 'Clear your first jammed wire.' },
  { id: 'full-press', name: 'Full Press', rule: 'Sweep all 5 wires in one Daily Dispatch.' },
  { id: 'first-strike', name: 'First-Strike Ace', rule: 'Solve a wire on Transmit #1.' },
  { id: 'alt-genius', name: 'Alt-Wire Genius', rule: 'Find a valid non-canonical split.' },
  { id: 'noise-canceller', name: 'Noise Canceller', rule: 'Eject the static letter correctly on Wire 4.' },
  { id: 'blindfolded', name: 'Blindfolded', rule: 'Solve the Blind Wire with zero hints.' },
  { id: 'no-ink', name: 'No Ink Spilled', rule: 'Finish a whole Dispatch using 0 Ink.' },
  { id: 'decoy-dodger', name: 'Decoy Dodger', rule: 'See a VALID DECOY stamp and still solve the wire.' },
  { id: 'triple-clear', name: 'Triple Clear', rule: 'Clear 3 wires back-to-back in one Dispatch.' },
  { id: 'sprinter', name: 'Deadline Sprinter', rule: 'Sweep a Dispatch in under 3 minutes.' },
  { id: 'weekly', name: 'Weekly Edition', rule: 'Reach a 7-day Daily Streak.' },
  { id: 'veteran', name: 'Wire Veteran', rule: 'Unbraid 100 wires across all your Dispatches.' },
];

/** Headline verdict for a finished edition, from its cleared-wire count. */
export function editionHeadline(cleared) {
  if (cleared === 5) return 'CLEAN SWEEP — FULL PRESS!';
  if (cleared >= 3) return `EDITION FILED (${cleared}/5)`;
  return `DEADLINE MISSED (${cleared}/5)`;
}
