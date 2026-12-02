// Deterministic randomness for CROSSTALK.
//
// Every puzzle, interleave pattern and screenshot scene in the game is
// derived from an explicit seed through the two functions in this file:
// an FNV-1a string hash (turns a calendar date such as "2026-12-02" into
// a number) and a mulberry32 generator (turns that number into a repeatable
// stream of fractions). The game logic never touches the built-in random generator or the
// wall clock, so the same seed always builds the same Daily Dispatch.

/** FNV-1a 32-bit hash of a string, returned as an unsigned integer. */
export function fnv1a(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: a tiny seeded PRNG. Same seed in, same stream out. */
export function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one element of `items` using the seeded stream. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Return a shuffled copy of `items` (Fisher-Yates driven by the seeded stream). */
export function shuffled(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}
