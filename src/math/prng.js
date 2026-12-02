// Deterministic pseudo-random number generator (Mulberry32) for reproducible
// headless sweeps, landscape searches, and basin-of-attraction probing.

/**
 * Create a seeded deterministic PRNG returning uniform floats in [0, 1).
 * Compatible with the `opts.random` hook of MinimaSweep and BasinAnalysis.
 *
 * @param {number} [seed=1]  32-bit unsigned integer seed
 * @returns {() => number}
 */
export function createPrng(seed = 1) {
    let a = seed >>> 0;
    return function next() {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Deterministically derive an independent 32-bit sub-seed from a base seed
 * and a job index (splitmix32 avalanche), so parallel worker scheduling order
 * never affects numerical outputs.
 *
 * @param {number} baseSeed
 * @param {number} index
 * @returns {number}
 */
export function deriveSeed(baseSeed, index) {
    let h = ((baseSeed >>> 0) ^ Math.imul((index + 1) >>> 0, 0x9e3779b1)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
}
