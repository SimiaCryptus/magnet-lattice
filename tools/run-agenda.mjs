#!/usr/bin/env node
// CLI-driven experimental investigation of docs/research-agenda.md (Suites 1–5)
// Generates raw JSON/JSONL artifacts plus a self-contained HTML report with SVG plots.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

import {buildPairs, energy, kinetic, torque} from '../src/model/physics.js';
import {step} from '../src/model/integrator.js';
import {relax, latticeSymmetries, statesEquivalent, transitionGraph} from '../src/model/analysis.js';
import {ciNeb, closestSymmetryImage} from '../src/model/neb.js';
import {createPrng} from '../src/math/prng.js';
import {parsePreset} from '../src/model/presets.js';
import {importJSON} from '../src/io/serialize.js';
import {getGitMeta} from './runner.mjs';
import {buildHtmlReport} from './report-html.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const CLI_PATH = path.join(__dirname, 'cli.mjs');
const OUT_DIR = path.join(EXP_DIR, 'results', 'agenda');

function runCli(args) {
    return execFileSync(process.execPath, [CLI_PATH, ...args], {
        cwd: EXP_DIR,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
    });
}

function readJsonl(filePath) {
    return fs
        .readFileSync(filePath, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line));
}

function median(arr) {
    if (!arr.length) return NaN;
    const s = arr.slice().sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]);
}

function ranks(arr) {
    const idx = arr.map((v, i) => ({v, i})).sort((a, b) => a.v - b.v);
    const r = new Array(arr.length);
    for (let i = 0; i < idx.length; ) {
        let j = i;
        while (j + 1 < idx.length && idx[j + 1].v === idx[i].v) j++;
        const avg = 0.5 * (i + j) + 1;
        for (let k = i; k <= j; k++) r[idx[k].i] = avg;
        i = j + 1;
    }
    return r;
}

function spearman(xs, ys) {
    const n = xs.length;
    if (n < 3) return NaN;
    const rx = ranks(xs);
    const ry = ranks(ys);
    const mx = rx.reduce((a, b) => a + b, 0) / n;
    const my = ry.reduce((a, b) => a + b, 0) / n;
    let num = 0,
        dx = 0,
        dy = 0;
    for (let i = 0; i < n; i++) {
        const a = rx[i] - mx,
            b = ry[i] - my;
        num += a * b;
        dx += a * a;
        dy += b * b;
    }
    return dx > 0 && dy > 0 ? num / Math.sqrt(dx * dy) : 0;
}

function bootstrapSpearman(xs, ys, resamples = 1000, seed = 999) {
    const rng = createPrng(seed);
    const n = xs.length;
    const rho = spearman(xs, ys);
    const vals = [];
    for (let b = 0; b < resamples; b++) {
        const bx = new Array(n);
        const by = new Array(n);
        for (let i = 0; i < n; i++) {
            const k = Math.floor(rng() * n);
            bx[i] = xs[k];
            by[i] = ys[k];
        }
        vals.push(spearman(bx, by));
    }
    vals.sort((a, b) => a - b);
    return {
        rho,
        ci: [vals[Math.floor(0.025 * resamples)], vals[Math.floor(0.975 * resamples)]],
    };
}

function wilsonCI(k, n, z = 1.96) {
    if (n <= 0) return [0, 0];
    const p = k / n;
    const denom = 1 + (z * z) / n;
    const center = (p + (z * z) / (2 * n)) / denom;
    const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
    return [Math.max(0, center - half), Math.min(1, center + half)];
}

/** Normal CDF approximation (Abramowitz & Stegun). */
function normCdf(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989422804014327 * Math.exp((-x * x) / 2);
    const p =
        d *
        t *
        (0.31938153 +
            t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x > 0 ? 1 - p : p;
}

/** Paired Wilcoxon signed-rank two-sided p-value (normal approximation). */
function wilcoxonSignedRankP(a, b) {
    const diffs = [];
    for (let i = 0; i < a.length; i++) {
        const d = a[i] - b[i];
        if (Math.abs(d) > 1e-12) diffs.push(d);
    }
    const n = diffs.length;
    if (n < 2) return 1.0;
    const r = ranks(diffs.map(Math.abs));
    let wPlus = 0;
    for (let i = 0; i < n; i++) if (diffs[i] > 0) wPlus += r[i];
    const mean = (n * (n + 1)) / 4;
    const sd = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24);
    const z = sd > 0 ? (wPlus - mean) / sd : 0;
    return 2 * (1 - normCdf(Math.abs(z)));
}

/** Two-proportion z-test two-sided p-value. */
function twoPropP(k1, n1, k2, n2) {
    const p1 = k1 / n1,
        p2 = k2 / n2;
    const pPool = (k1 + k2) / (n1 + n2);
    const se = Math.sqrt(pPool * (1 - pPool) * (1 / n1 + 1 / n2));
    if (se <= 1e-15) return 1.0;
    return 2 * (1 - normCdf(Math.abs(p1 - p2) / se));
}

function log(msg) {
    process.stderr.write(`[agenda] ${msg}\n`);
}

async function main() {
    const t0 = Date.now();
    fs.mkdirSync(OUT_DIR, {recursive: true});
    const conc = Math.min(os.cpus().length, 8);

    // -------------------------------------------------------------------------
    // Suite 1: Baseline & Symplectic Convergence (via CLI)
    // -------------------------------------------------------------------------
    log('Running Suite 1: verify + symplectic convergence sweep via CLI...');
    runCli(['verify', '--quiet']);
    const s1CfgPath = path.join(OUT_DIR, 'suite1-cfg.json');
    const s1Out = path.join(OUT_DIR, 'suite1');
    fs.writeFileSync(
        s1CfgPath,
        JSON.stringify(
            {
                job: 'simulate',
                geometries: ['rect:2x1'],
                params: {k: [1.0], m: [1.0], I: [1.0], gamma: [0.0]},
                simulate: {
                    h: [0.04, 0.02, 0.01, 0.005],
                    integrator: ['verlet', 'variational'],
                    steps: 8000,
                    sampleEvery: 2000,
                    init: 'random',
                },
                seeds: [7],
                concurrency: conc,
                format: 'jsonl',
            },
            null,
            2,
        ),
    );
    runCli(['sweep', '--config', s1CfgPath, '--out', s1Out, '--quiet']);
    const suite1Rows = readJsonl(path.join(s1Out, 'summary.jsonl'));

    // -------------------------------------------------------------------------
    // Suite 2 (H1): Geometry & Frustration Regime Mapping (via CLI)
    // -------------------------------------------------------------------------
    log('Running Suite 2 (H1): geometry & frustration landscape sweep via CLI...');
    const s2Geoms = [
        'square:2',
        'square:3',
        'square:4',
        'rect:4x1',
        'rect:3x2',
        'rect:4x2',
        'ring:3',
        'ring:4',
        'ring:5',
        'ring:6',
        'square:3:vac=4',
        'square:3:vac=0',
    ];
    const s2CfgPath = path.join(OUT_DIR, 'suite2-cfg.json');
    const s2Out = path.join(OUT_DIR, 'suite2');
    fs.writeFileSync(
        s2CfgPath,
        JSON.stringify(
            {
                job: 'landscape',
                geometries: s2Geoms,
                params: {k: [1.0], m: [1.0], I: [1.0]},
                landscape: {
                    starts: 250,
                    basins: true,
                    randomDirs: 16,
                    bisectTol: 0.005,
                    spotChecks: 6,
                    barrierSamples: 32,
                },
                seeds: [101, 102, 103],
                concurrency: conc,
                format: 'jsonl',
            },
            null,
            2,
        ),
    );
    runCli(['sweep', '--config', s2CfgPath, '--out', s2Out, '--quiet']);
    const s2States = readJsonl(path.join(s2Out, 'states.jsonl'));

    // Aggregate Suite 2 by geometry & compute H1 Spearman correlation
    const byGeom = new Map();
    for (const s of s2States) {
        if (!byGeom.has(s.geometry)) byGeom.set(s.geometry, []);
        byGeom.get(s.geometry).push(s);
    }
    const geomSummary = s2Geoms.map((geom) => {
        const rows = byGeom.get(geom) || [];
        const seeds = [...new Set(rows.map((r) => r.seed))];
        const N = rows[0]?.N ?? 0;
        const meanCatalogSize = rows.length / Math.max(1, seeds.length);
        const gsRows = rows.filter((r) => r.stateId === 1);
        const groundEnergy = gsRows.reduce((a, r) => a + r.energy, 0) / Math.max(1, gsRows.length);
        const groundLambdaMin =
            gsRows.reduce((a, r) => a + r.lambdaMin, 0) / Math.max(1, gsRows.length);
        const groundBasinShare =
            gsRows.reduce((a, r) => a + (r.basinShare ?? 0), 0) / Math.max(1, gsRows.length);

        let entSum = 0;
        for (const sd of seeds) {
            const sub = rows.filter((r) => r.seed === sd && r.basinShare > 0);
            let h = 0;
            for (const r of sub) h -= r.basinShare * Math.log(r.basinShare);
            entSum += h;
        }
        const basinEntropy = entSum / Math.max(1, seeds.length);

        const stable = rows.filter((r) => !r.saddle);
        const raysPerState = 4 * N + 16;
        const nmSum = stable.reduce((a, r) => a + (r.nonMonotoneRays ?? 0), 0);
        const nonMonotoneFrac = stable.length ? nmSum / (stable.length * raysPerState) : 0;

        return {
            geometry: geom,
            N,
            meanCatalogSize,
            groundEnergy,
            groundLambdaMin,
            groundBasinShare,
            basinEntropy,
            nonMonotoneFrac,
        };
    });

    // H1 correlation on frustrated multi-state geometries (N >= 4, non-saddle)
    const h1Pool = s2States.filter(
        (s) => !s.saddle && s.basinShare !== null && s.N >= 4 && s.lambdaMin >= -1e-6,
    );
    const h1Stats = bootstrapSpearman(
        h1Pool.map((s) => s.lambdaMin),
        h1Pool.map((s) => s.basinShare),
        1000,
        101,
    );

    // -------------------------------------------------------------------------
    // Suite 3 (H2): Basin Convexity & Scaling (via CLI)
    // -------------------------------------------------------------------------
    log('Running Suite 3 (H2): basin convexity & star-shaped volume scaling via CLI...');
    const s3Geoms = ['square:2', 'rect:3x2', 'square:3', 'rect:4x3', 'square:4'];
    const s3CfgPath = path.join(OUT_DIR, 'suite3-cfg.json');
    const s3Out = path.join(OUT_DIR, 'suite3');
    fs.writeFileSync(
        s3CfgPath,
        JSON.stringify(
            {
                job: 'landscape',
                geometries: s3Geoms,
                params: {k: [1.0], m: [1.0], I: [1.0]},
                landscape: {
                    starts: 400,
                    basins: true,
                    randomDirs: 32,
                    bisectTol: 0.004,
                    spotChecks: 8,
                    barrierSamples: 32,
                },
                seeds: [201, 202, 203],
                concurrency: conc,
                format: 'jsonl',
            },
            null,
            2,
        ),
    );
    runCli(['sweep', '--config', s3CfgPath, '--out', s3Out, '--quiet']);
    const s3States = readJsonl(path.join(s3Out, 'states.jsonl'));

    const s3ByN = s3Geoms.map((geom) => {
        const rows = s3States.filter((r) => r.geometry === geom && !r.saddle);
        const N = rows[0]?.N ?? 0;
        const ratios = rows
            .filter((r) => r.basinShare > 1e-4 && r.ballVolFrac > 0)
            .map((r) => Math.abs(Math.log10(Math.max(r.ballVolFrac, 1e-30) / r.basinShare)));
        const meanAbsLogRatio = ratios.length
            ? ratios.reduce((a, b) => a + b, 0) / ratios.length
            : 0;
        const raysPerState = 4 * N + 32;
        const nmSum = rows.reduce((a, r) => a + (r.nonMonotoneRays ?? 0), 0);
        const nonMonotoneFrac = rows.length ? nmSum / (rows.length * raysPerState) : 0;
        return {geometry: geom, N, meanAbsLogRatio, nonMonotoneFrac, count: rows.length};
    });

    // -------------------------------------------------------------------------
    // Suite 4 (H3): Straight-Ray Barriers vs. Exact CI-NEB Saddles
    // -------------------------------------------------------------------------
    log('Running Suite 4 (H3): CI-NEB saddle refinement on CLI-generated landscapes...');
    const s4Geoms = ['rect:2x1', 'square:2', 'ring:5', 'rect:3x2', 'square:3', 'square:4'];
    const s4Barriers = [];
    const gallery = [];
    const gallerySet = new Set(['square:2', 'square:3', 'square:4', 'ring:5', 'square:3:vac=4']);

    for (const geom of [...s4Geoms, 'square:3:vac=4']) {
        const gOut = path.join(OUT_DIR, 'suite4', geom.replace(/[:=]/g, '_'));
        runCli([
            'landscape',
            '--preset',
            geom,
            '--starts',
            '200',
            '--basins',
            '--random-dirs',
            '12',
            '--seed',
            '301',
            '--out',
            gOut,
            '--quiet',
        ]);
        const doc = importJSON(fs.readFileSync(path.join(gOut, 'catalog.json'), 'utf8'));
        const positions = doc.magnets.map((m) => m.cell);
        const n = positions.length;
        const pairs = buildPairs(positions, doc.params);
        const ops = latticeSymmetries(positions);
        const entries = doc.catalog.entries.map((e) => ({...e, theta: Float64Array.from(e.theta)}));

        if (gallerySet.has(geom) && entries.length) {
            const gs = entries[0];
            const rs = doc.catalog.randomStarts;
            gallery.push({
                geometry: geom,
                positions,
                theta: Array.from(gs.theta),
                energy: gs.energy,
                lambdaMin: gs.lambdaMin,
                basinShare: rs > 0 ? gs.randomHits / rs : null,
                circulation: gs.circulation,
            });
        }

        if (!s4Geoms.includes(geom)) continue;
        const graph = transitionGraph(entries);
        const byId = new Map(entries.map((e) => [e.id, e]));

        for (const edge of graph.edges) {
            if (edge.to <= 0 || !Number.isFinite(edge.barrier)) continue;
            const fromE = byId.get(edge.from);
            const toE = byId.get(edge.to);
            if (!fromE || !toE || fromE.saddle || toE.saddle) continue;

            // Find the lowest-barrier escaping ray for this edge to seed the homotopy class
            const allRecs = [
                ...(fromE.basin?.singles ?? []),
                ...(fromE.basin?.modes ?? []),
                ...(fromE.basin?.randoms ?? []),
            ].filter((r) => r.escaped && r.target === edge.to && Number.isFinite(r.barrier));
            allRecs.sort((a, b) => a.barrier - b.barrier);
            const bestRay = allRecs[0];
            let midpoint = null;
            if (bestRay) {
                midpoint = Float64Array.from(fromE.theta);
                const amp = 0.65 * bestRay.radius * bestRay.sign;
                if (bestRay.i !== undefined) {
                    midpoint[bestRay.i] += amp;
                } else if (bestRay.dir) {
                    for (let i = 0; i < n; i++) midpoint[i] += amp * bestRay.dir[i];
                } else {
                    midpoint = null;
                }
            }

            const targetImg = closestSymmetryImage(
                fromE.theta,
                toE.theta,
                ops,
                edge.from === edge.to,
            );
            const neb = ciNeb(fromE.theta, targetImg.theta, pairs, n, {
                images: 15,
                maxIter: 600,
                tol: 1e-5,
                midpoint,
            });
            if (neb.barrier > 1e-5) {
                s4Barriers.push({
                    geometry: geom,
                    N: n,
                    from: edge.from,
                    to: edge.to,
                    rayBarrier: edge.barrier,
                    nebBarrier: neb.barrier,
                    ratio: edge.barrier / neb.barrier,
                    curvature: neb.curvatureRatio,
                    morseIndex: neb.morseIndex,
                    converged: neb.converged,
                });
            }
        }
    }

    const s4ByGeom = s4Geoms.map((geom) => {
        const sub = s4Barriers.filter((b) => b.geometry === geom);
        return {
            geometry: geom,
            count: sub.length,
            medianNeb: median(sub.map((b) => b.nebBarrier)),
            medianRay: median(sub.map((b) => b.rayBarrier)),
            medianRatio: median(sub.map((b) => b.ratio)),
            meanCurvature: sub.length
                ? sub.reduce((a, b) => a + b.curvature, 0) / sub.length
                : NaN,
            index1Count: sub.filter((b) => b.morseIndex === 1).length,
        };
    });
    const overallMedianRatio = median(s4Barriers.map((b) => b.ratio));
    const wilcoxonP = wilcoxonSignedRankP(
        s4Barriers.map((b) => b.rayBarrier),
        s4Barriers.map((b) => b.nebBarrier),
    );

    // -------------------------------------------------------------------------
    // Suite 5 (H4): Inertial vs. Overdamped Basin Reshaping
    // -------------------------------------------------------------------------
    log('Running Suite 5 (H4): inertial vs. overdamped basin reshaping on square:3...');
    const s5Geom = 'square:3';
    const s5Lat = parsePreset(s5Geom);
    const s5Pos = s5Lat.cellPositions();
    const s5N = s5Pos.length;
    const s5Params = {k: 1.0, m: 1.0, I: 1.0, gamma: 0.0};
    const s5Pairs = buildPairs(s5Pos, s5Params);
    const s5Ops = latticeSymmetries(s5Pos);

    // Load reference catalog for square:3 from Suite 4
    const s5CatDoc = importJSON(
        fs.readFileSync(path.join(OUT_DIR, 'suite4', 'square_3', 'catalog.json'), 'utf8'),
    );
    const s5Catalog = s5CatDoc.catalog.entries.map((e) => ({
        ...e,
        theta: Float64Array.from(e.theta),
    }));

    const matchCatalog = (theta) => {
        for (const e of s5Catalog) {
            if (statesEquivalent(theta, e.theta, s5Ops, 1e-3)) return e.id;
        }
        return 0;
    };

    const trials = 160;
    const rng5 = createPrng(505);
    const starts5 = Array.from({length: trials}, () => {
        const q = new Float64Array(s5N);
        for (let i = 0; i < s5N; i++) q[i] = (rng5() * 2 - 1) * Math.PI;
        return q;
    });

    const summarizeHits = (counts) => {
        const gsHits = counts.get(1) ?? 0;
        let H = 0;
        for (const c of counts.values()) {
            const p = c / trials;
            if (p > 0) H -= p * Math.log(p);
        }
        const [ciLo, ciHi] = wilsonCI(gsHits, trials);
        return {gsHits, groundShare: gsHits / trials, ciLo, ciHi, entropy: H};
    };

    // Overdamped gradient-flow baseline (relax)
    const relaxCounts = new Map();
    for (const q0 of starts5) {
        const r = relax(q0, s5Pairs, s5N, {maxIter: 800, tol: 1e-8});
        const id = matchCatalog(r.theta);
        relaxCounts.set(id, (relaxCounts.get(id) ?? 0) + 1);
    }
    const relaxBaseline = summarizeHits(relaxCounts);

    // Inertial damped trajectories across gamma & both integrators
    const gammas5 = [0.05, 0.1, 0.2, 0.5, 1.0, 2.0];
    const s5Rows = [];
    for (const method of ['verlet', 'variational']) {
        for (const gamma of gammas5) {
            const counts = new Map();
            const dParams = {...s5Params, gamma};
            const h = 0.025;
            const maxSteps = Math.min(8000, Math.round(400 / Math.max(gamma, 0.05)));
            for (const q0 of starts5) {
                let st = {theta: Float64Array.from(q0), thetaDot: new Float64Array(s5N)};
                for (let k = 0; k < maxSteps; k++) {
                    st = step(st, s5Pairs, dParams, h, method);
                    if ((k & 31) === 31) {
                        const T = kinetic(st.thetaDot, dParams.I);
                        if (T < 1e-5) {
                            const tau = torque(st.theta, s5Pairs, s5N);
                            let mt = 0;
                            for (let i = 0; i < s5N; i++) mt = Math.max(mt, Math.abs(tau[i]));
                            if (mt < 1e-3) break;
                        }
                    }
                }
                const polished = relax(st.theta, s5Pairs, s5N, {maxIter: 400, tol: 1e-7});
                const id = matchCatalog(polished.theta);
                counts.set(id, (counts.get(id) ?? 0) + 1);
            }
            s5Rows.push({integrator: method, gamma, ...summarizeHits(counts)});
        }
    }

    const lowG = s5Rows.find((r) => r.integrator === 'verlet' && r.gamma === 0.05);
    const highG = s5Rows.find((r) => r.integrator === 'verlet' && r.gamma === 2.0);
    const h4P = twoPropP(lowG.gsHits, trials, relaxBaseline.gsHits, trials);

    // -------------------------------------------------------------------------
    // Evaluate H1–H4 Verdicts & Write Report
    // -------------------------------------------------------------------------
    const s3MaxBias = Math.max(...s3ByN.map((d) => d.meanAbsLogRatio));
    const s3Grow = s3ByN[s3ByN.length - 1].meanAbsLogRatio > s3ByN[0].meanAbsLogRatio;
    const s4L4 = s4ByGeom.find((g) => g.geometry === 'square:4');

    const verdicts = [
        {
            id: 'H1',
            title: 'Linear vs. Global Stability',
            status: h1Stats.rho < 0.3 ? 'CONFIRMED' : h1Stats.rho < 0.6 ? 'MIXED' : 'REFUTED',
            summary:
                h1Stats.rho < 0.3
                    ? 'Linear stiffness λ_min is weakly/negatively correlated with global Monte Carlo basin share across frustrated 2D geometries.'
                    : 'Moderate-to-strong positive correlation observed between λ_min and global basin share.',
            stat: `Spearman ρ = ${h1Stats.rho.toFixed(3)}, 95% CI [${h1Stats.ci[0].toFixed(2)}, ${h1Stats.ci[1].toFixed(2)}]`,
        },
        {
            id: 'H2',
            title: 'Star-Shaped Volume Bias',
            status: s3Grow && s3MaxBias > 0.3 ? 'CONFIRMED' : 'MIXED',
            summary:
                'Discrepancy between ballVolumeFraction and Monte Carlo basin share grows with N as basins become non-star-shaped.',
            stat: `N=4 bias ${s3ByN[0].meanAbsLogRatio.toFixed(2)} → N=16 bias ${s3ByN[s3ByN.length - 1].meanAbsLogRatio.toFixed(2)} dex`,
        },
        {
            id: 'H3',
            title: 'Ray vs. CI-NEB Barriers',
            status:
                overallMedianRatio > 1.2 && wilcoxonP < 0.05
                    ? 'CONFIRMED'
                    : overallMedianRatio > 1.05
                      ? 'MIXED'
                      : 'REFUTED',
            summary:
                'Cooperative multi-rotor CI-NEB pathways systematically undercut straight-ray energy-maximum barrier bounds.',
            stat: `Median ratio = ${overallMedianRatio.toFixed(2)}× (square:4 ${Number.isFinite(s4L4?.medianRatio) ? s4L4.medianRatio.toFixed(2) + '×' : 'n/a'}), p = ${wilcoxonP.toExponential(2)}`,
        },
        {
            id: 'H4',
            title: 'Inertial Basin Reshaping',
            status:
                lowG.groundShare > relaxBaseline.groundShare && h4P < 0.05
                    ? 'CONFIRMED'
                    : Math.abs(lowG.groundShare - relaxBaseline.groundShare) > 0.05
                      ? 'MIXED'
                      : 'REFUTED',
            summary:
                lowG.groundShare > relaxBaseline.groundShare
                    ? 'Underdamped inertia increases ground-state basin share via ballistic barrier crossing relative to gradient flow.'
                    : 'Underdamped inertia alters or preserves basin share without increasing ground-state dominance.',
            stat: `γ=0.05: ${(100 * lowG.groundShare).toFixed(1)}% vs relax(): ${(100 * relaxBaseline.groundShare).toFixed(1)}% (p=${h4P.toExponential(2)})`,
        },
    ];

    const reportData = {
        meta: {
            timestamp: new Date().toISOString(),
            nodeVersion: process.version,
            git: getGitMeta(),
            wallTimeMs: Date.now() - t0,
        },
        verdicts,
        gallery,
        suite1: {convergence: suite1Rows},
        suite2: {states: s2States, geomSummary, h1Stats},
        suite3: {byN: s3ByN},
        suite4: {barriers: s4Barriers, byGeometry: s4ByGeom, overallMedianRatio, wilcoxonP},
        suite5: {geometry: s5Geom, trials, relaxBaseline, rows: s5Rows, lowG, highG, h4P},
    };

    fs.writeFileSync(path.join(OUT_DIR, 'agenda-data.json'), JSON.stringify(reportData, null, 2) + '\n');
    const html = buildHtmlReport(reportData);
    const reportPath = path.join(OUT_DIR, 'report.html');
    fs.writeFileSync(reportPath, html);
    log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s! Report written to ${reportPath}`);
    for (const v of verdicts) {
        log(`  ${v.id} [${v.status}] ${v.stat}`);
    }
}

main().catch((err) => {
    process.stderr.write(`Agenda script failed: ${err?.stack ?? err}\n`);
    process.exit(1);
});
