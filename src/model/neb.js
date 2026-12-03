// Climbing-Image Nudged Elastic Band (CI-NEB) on the N-torus T^N.
// Finds minimum energy paths (MEPs) and exact index-1 saddle barriers between
// two local minima of the 2D dipole lattice.

import {energy, gradient, hessian} from './physics.js';
import {jacobiEigen} from '../math/linalg.js';
import {symmetryImages} from './analysis.js';

function wrapAngle(a) {
    return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Wrapped displacement b - a on T^N in (-pi, pi]^N. */
export function torusDiff(b, a) {
    const n = a.length;
    const d = new Float64Array(n);
    for (let i = 0; i < n; i++) d[i] = wrapAngle(b[i] - a[i]);
    return d;
}

function norm2(v) {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i] * v[i];
    return Math.sqrt(s);
}

/**
 * Choose the symmetry image of `thetaB` closest (in wrapped L2 distance) to
 * `thetaA` (excluding `thetaA` itself when `excludeSelf` is true, e.g. for
 * self-transitions onto a flipped copy).
 */
export function closestSymmetryImage(thetaA, thetaB, ops, excludeSelf = false) {
    const imgs = symmetryImages(thetaB, ops);
    let best = null;
    let bestDist = Infinity;
    for (const img of imgs) {
        const d = norm2(torusDiff(img, thetaA));
        if (excludeSelf && d < 1e-3) continue;
        if (d < bestDist) {
            bestDist = d;
            best = img;
        }
    }
    return best
        ? {theta: best, dist: bestDist}
        : {theta: Float64Array.from(thetaB), dist: norm2(torusDiff(thetaB, thetaA))};
}

/**
 * Climbing-Image Nudged Elastic Band (Henkelman, Uberuaga & Jónsson, 2000)
 * on the N-torus T^N using FIRE-like damped velocity-Verlet relaxation.
 *
 * @param {Float64Array} thetaA  start minimum
 * @param {Float64Array} thetaB  end minimum (already aligned to closest image)
 * @param {Array} pairs          buildPairs() output
 * @param {number} n             magnet count
 * @param {object} [opts]
 * @returns {{
 *   barrier: number,
 *   saddleEnergy: number,
 *   saddleTheta: Float64Array,
 *   morseIndex: number,
 *   lambda0: number,
 *   lambda1: number,
 *   pathLength: number,
 *   chordLength: number,
 *   curvatureRatio: number,
 *   energies: number[],
 *   converged: boolean,
 *   iterations: number,
 *   maxForce: number
 * }}
 */
export function ciNeb(thetaA, thetaB, pairs, n, opts = {}) {
    const {
        images = 15,
        kSpring = 1.0,
        maxIter = 800,
        tol = 1e-5,
        climbAfter = 40,
        dtInit = 0.05,
        dtMax = 0.25,
        jitter = 0.02,
        midpoint = null,
    } = opts;

    const M = Math.max(5, images);
    const diffAB = torusDiff(thetaB, thetaA);
    const chordLength = norm2(diffAB);

    // Initialize geodesic interpolation on T^N (optionally piecewise through `midpoint`
    // to select a specific homotopy class on the torus), plus tiny deterministic
    // symmetry-breaking perturbation on interior images.
    const band = new Array(M);
    const midIdx = Math.floor((M - 1) / 2);
    const d1 = midpoint ? torusDiff(midpoint, thetaA) : null;
    const d2 = midpoint ? torusDiff(thetaB, midpoint) : null;
    for (let m = 0; m < M; m++) {
        const frac = m / (M - 1);
        const q = new Float64Array(n);
        const env = Math.sin(Math.PI * frac);
        for (let i = 0; i < n; i++) {
            const j =
                jitter > 0 && m > 0 && m < M - 1
                    ? jitter * env * Math.sin(1.7 * (i + 1) + 0.9 * m)
                    : 0;
            if (midpoint) {
                if (m <= midIdx) {
                    const f1 = m / midIdx;
                    q[i] = wrapAngle(thetaA[i] + f1 * d1[i] + j);
                } else {
                    const f2 = (m - midIdx) / (M - 1 - midIdx);
                    q[i] = wrapAngle(midpoint[i] + f2 * d2[i] + j);
                }
            } else {
                q[i] = wrapAngle(thetaA[i] + frac * diffAB[i] + j);
            }
        }
        band[m] = q;
    }

    const vels = Array.from({length: M}, () => new Float64Array(n));
    let dt = dtInit;
    let alpha = 0.1;
    let nPos = 0;
    let maxForce = Infinity;
    let converged = false;
    let iterations = 0;
    const energies = new Array(M);

    const forces = Array.from({length: M}, () => new Float64Array(n));

    const computeForces = (climbing) => {
        for (let m = 0; m < M; m++) energies[m] = energy(band[m], pairs);
        let iMax = 1;
        for (let m = 2; m < M - 1; m++) {
            if (energies[m] > energies[iMax]) iMax = m;
        }

        let maxF = 0;
        for (let m = 1; m < M - 1; m++) {
            const g = gradient(band[m], pairs, n);
            const dPlus = torusDiff(band[m + 1], band[m]);
            const dMinus = torusDiff(band[m], band[m - 1]);
            const lenPlus = norm2(dPlus);
            const lenMinus = norm2(dMinus);

            // Henkelman-Jónsson improved tangent
            const tau = new Float64Array(n);
            const ePrev = energies[m - 1];
            const eCurr = energies[m];
            const eNext = energies[m + 1];
            if (eNext > eCurr && eCurr > ePrev) {
                tau.set(dPlus);
            } else if (ePrev > eCurr && eCurr > eNext) {
                tau.set(dMinus);
            } else {
                const dEMax = Math.max(Math.abs(eNext - eCurr), Math.abs(ePrev - eCurr));
                const dEMin = Math.min(Math.abs(eNext - eCurr), Math.abs(ePrev - eCurr));
                if (eNext > ePrev) {
                    for (let i = 0; i < n; i++) tau[i] = dPlus[i] * dEMax + dMinus[i] * dEMin;
                } else {
                    for (let i = 0; i < n; i++) tau[i] = dPlus[i] * dEMin + dMinus[i] * dEMax;
                }
            }
            const tNorm = norm2(tau);
            if (tNorm > 1e-14) {
                for (let i = 0; i < n; i++) tau[i] /= tNorm;
            }

            let gDotT = 0;
            for (let i = 0; i < n; i++) gDotT += g[i] * tau[i];

            const f = forces[m];
            if (climbing && m === iMax) {
                // Climbing image: invert force component along tangent, no spring force
                for (let i = 0; i < n; i++) {
                    f[i] = -g[i] + 2 * gDotT * tau[i];
                }
            } else {
                const fSpring = kSpring * (lenPlus - lenMinus);
                for (let i = 0; i < n; i++) {
                    const fPerp = -(g[i] - gDotT * tau[i]);
                    f[i] = fPerp + fSpring * tau[i];
                }
            }
            const fn = norm2(f);
            if (fn > maxF) maxF = fn;
        }
        return {maxF, iMax};
    };

    let iMax = 1;
    for (let iter = 0; iter < maxIter; iter++) {
        iterations = iter + 1;
        const climbing = iter >= climbAfter;
        const res = computeForces(climbing);
        maxForce = res.maxF;
        iMax = res.iMax;
        if (climbing && maxForce < tol) {
            converged = true;
            break;
        }

        // FIRE velocity mixing across all interior images
        let P = 0;
        let vNormSq = 0;
        let fNormSq = 0;
        for (let m = 1; m < M - 1; m++) {
            const v = vels[m];
            const f = forces[m];
            for (let i = 0; i < n; i++) {
                P += v[i] * f[i];
                vNormSq += v[i] * v[i];
                fNormSq += f[i] * f[i];
            }
        }
        const vNorm = Math.sqrt(vNormSq);
        const fNorm = Math.sqrt(fNormSq);
        if (P > 0) {
            const mix = fNorm > 1e-30 ? (alpha * vNorm) / fNorm : 0;
            for (let m = 1; m < M - 1; m++) {
                const v = vels[m];
                const f = forces[m];
                for (let i = 0; i < n; i++) v[i] = (1 - alpha) * v[i] + mix * f[i];
            }
            nPos++;
            if (nPos > 5) {
                dt = Math.min(dt * 1.1, dtMax);
                alpha *= 0.99;
            }
        } else {
            for (let m = 1; m < M - 1; m++) vels[m].fill(0);
            dt = Math.max(dt * 0.5, 1e-4);
            alpha = 0.1;
            nPos = 0;
        }

        // Semi-implicit Euler step with max displacement cap for stability
        for (let m = 1; m < M - 1; m++) {
            const v = vels[m];
            const f = forces[m];
            const q = band[m];
            let stepSq = 0;
            for (let i = 0; i < n; i++) {
                v[i] += f[i] * dt;
                const dq = v[i] * dt;
                stepSq += dq * dq;
            }
            const stepLen = Math.sqrt(stepSq);
            const scale = stepLen > 0.15 ? 0.15 / stepLen : 1;
            for (let i = 0; i < n; i++) {
                q[i] = wrapAngle(q[i] + v[i] * dt * scale);
            }
        }
    }

    // Final evaluation
    for (let m = 0; m < M; m++) energies[m] = energy(band[m], pairs);
    iMax = 1;
    for (let m = 2; m < M - 1; m++) if (energies[m] > energies[iMax]) iMax = m;

    let pathLength = 0;
    for (let m = 0; m < M - 1; m++) pathLength += norm2(torusDiff(band[m + 1], band[m]));

    const saddleTheta = Float64Array.from(band[iMax]);
    const saddleEnergy = energies[iMax];
    const eig = jacobiEigen(hessian(saddleTheta, pairs, n)).values;
    let morseIndex = 0;
    for (let i = 0; i < n; i++) if (eig[i] < -1e-7) morseIndex++;

    return {
        barrier: saddleEnergy - energies[0],
        saddleEnergy,
        saddleTheta,
        morseIndex,
        lambda0: eig[0],
        lambda1: n > 1 ? eig[1] : null,
        pathLength,
        chordLength,
        curvatureRatio: chordLength > 1e-12 ? pathLength / chordLength : 1,
        energies,
        converged,
        iterations,
        maxForce,
    };
}
