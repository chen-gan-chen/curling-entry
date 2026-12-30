// A tiny seeded generator (mulberry32). The same seed deals the same AI mistakes and the same
// staged screenshot scenes, so a frame can be reproduced exactly; live games seed from the clock.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roughly bell-shaped noise in [-1, 1], for human-looking aim and weight errors. */
export function bell(random) {
  return (random() + random() + random()) / 1.5 - 1;
}
