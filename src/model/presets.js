// Standard planar lattice geometry generators for experiments and CLI presets.
// Pure ES6 module with no browser dependencies.

import {Lattice} from './lattice.js';

const round3 = (v) => Math.round(v * 1000) / 1000;

/**
 * Centered L×L integer square lattice.
 * @param {number} L
 * @param {number} [pitch=48]
 */
export function square(L, pitch = 48) {
    return rect(L, L, pitch);
}

/**
 * Centered W×H integer rectangular lattice.
 * @param {number} W
 * @param {number} H
 * @param {number} [pitch=48]
 */
export function rect(W, H, pitch = 48) {
    if (!Number.isInteger(W) || W < 1 || !Number.isInteger(H) || H < 1) {
        throw new Error(`rect: W and H must be positive integers (got ${W}x${H})`);
    }
    const extent = Math.max(8, Math.ceil(Math.max(W, H) / 2) + 2);
    const lat = new Lattice(pitch, true, extent);
    const ox = Math.floor(W / 2);
    const oy = Math.floor(H / 2);
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            lat.add([x - ox, y - oy], 0);
        }
    }
    return lat;
}

/**
 * N magnets evenly spaced on a circle (snap = false).
 * Default radius ensures chord length >= 1 cell between adjacent magnets.
 * @param {number} N
 * @param {number} [radius]
 * @param {number} [pitch=48]
 */
export function ring(N, radius = undefined, pitch = 48) {
    if (!Number.isInteger(N) || N < 2) {
        throw new Error(`ring: N must be an integer >= 2 (got ${N})`);
    }
    const minR = 0.5 / Math.sin(Math.PI / N);
    const R = radius !== undefined ? radius : Math.max(1, minR);
    if (!Number.isFinite(R) || R <= 0) {
        throw new Error(`ring: radius must be positive (got ${R})`);
    }
    const lat = new Lattice(pitch, false, null);
    for (let i = 0; i < N; i++) {
        const a = (2 * Math.PI * i) / N;
        lat.add([round3(R * Math.cos(a)), round3(R * Math.sin(a))], 0);
    }
    return lat;
}

/**
 * L×L equilateral triangular lattice with unit nearest-neighbor spacing (snap = false).
 * @param {number} L
 * @param {number} [pitch=48]
 */
export function triangular(L, pitch = 48) {
    if (!Number.isInteger(L) || L < 1) {
        throw new Error(`triangular: L must be a positive integer (got ${L})`);
    }
    const lat = new Lattice(pitch, false, null);
    const dy = Math.sqrt(3) / 2;
    const pts = [];
    let cx = 0;
    let cy = 0;
    for (let j = 0; j < L; j++) {
        for (let i = 0; i < L; i++) {
            const x = i + 0.5 * j;
            const y = j * dy;
            pts.push([x, y]);
            cx += x;
            cy += y;
        }
    }
    cx /= pts.length;
    cy /= pts.length;
    for (const [x, y] of pts) {
        lat.add([round3(x - cx), round3(y - cy)], 0);
    }
    return lat;
}

/**
 * Return a copy of `lattice` with magnets at the given 0-based indices removed.
 * @param {Lattice} lattice
 * @param {Iterable<number>} indices
 */
export function withVacancies(lattice, indices) {
    const drop = new Set(indices);
    const out = new Lattice(lattice.pitch, lattice.snap, lattice.extent);
    out.minSeparation = lattice.minSeparation;
    lattice.magnets.forEach((mg, idx) => {
        if (!drop.has(idx)) out.add([mg.cell[0], mg.cell[1]], mg.theta, mg.id);
    });
    return out;
}

/**
 * Parse a preset string into a Lattice instance.
 * Supported forms:
 *   - `square:3`
 *   - `rect:4x2`
 *   - `ring:6` or `ring:6@1.5`
 *   - `tri:3` or `triangular:3`
 * Optional vacancy suffix: `:vac=0,3` (e.g. `square:4:vac=5`).
 *
 * @param {string} spec
 * @returns {Lattice}
 */
export function parsePreset(spec) {
    if (typeof spec !== 'string' || !spec.trim()) {
        throw new Error('Preset spec must be a non-empty string');
    }
    const parts = spec.trim().split(':');
    const kind = parts[0].toLowerCase();
    const arg = parts[1];
    if (!arg) throw new Error(`Invalid preset "${spec}" (expected kind:size)`);

    let lat;
    if (kind === 'square' || kind === 'sq') {
        const L = Number(arg);
        lat = square(L);
    } else if (kind === 'rect') {
        const m = /^(\d+)x(\d+)$/i.exec(arg);
        if (!m) throw new Error(`Invalid rect preset "${spec}" (expected rect:WxH)`);
        lat = rect(Number(m[1]), Number(m[2]));
    } else if (kind === 'ring') {
        const [nStr, rStr] = arg.split('@');
        const N = Number(nStr);
        const R = rStr !== undefined ? Number(rStr) : undefined;
        lat = ring(N, R);
    } else if (kind === 'tri' || kind === 'triangular') {
        const L = Number(arg);
        lat = triangular(L);
    } else {
        throw new Error(`Unknown preset kind "${kind}" (expected square, rect, ring, tri)`);
    }

    for (let i = 2; i < parts.length; i++) {
        const opt = parts[i];
        if (opt.startsWith('vac=')) {
            const idxs = opt
                .slice(4)
                .split(',')
                .filter(Boolean)
                .map((s) => {
                    const n = Number(s);
                    if (!Number.isInteger(n) || n < 0)
                        throw new Error(`Invalid vacancy index "${s}" in "${spec}"`);
                    return n;
                });
            lat = withVacancies(lat, idxs);
        } else {
            throw new Error(`Unknown preset modifier "${opt}" in "${spec}"`);
        }
    }
    return lat;
}
