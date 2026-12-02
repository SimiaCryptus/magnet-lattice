// Pure headless execution engines for magnet-lattice CLI and worker threads.
// Zero browser dependencies.

import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

import {Lattice} from '../src/model/lattice.js';
import {buildPairs, energy, kinetic, angularMomentum, torque} from '../src/model/physics.js';
import {step} from '../src/model/integrator.js';
import {
    relax,
    analyze,
    MinimaSweep,
    BasinAnalysis,
    basinFraction,
    describeState,
    latticeSymmetries,
    relinkBasinTargets,
    transitionGraph,
} from '../src/model/analysis.js';
import {exportJSON, importJSON} from '../src/io/serialize.js';
import {transitionGraphToCSV, transitionGraphToDOT} from '../src/io/export-graph.js';
import {createPrng} from '../src/math/prng.js';
import {parsePreset} from '../src/model/presets.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');

/** Load a Lattice + params from `--input` JSON, `--preset` spec, or default dimer. */
export function loadArrangement(opts) {
    const params = {
        k: opts.k ?? 1.0,
        m: opts.m ?? 1.0,
        I: opts.I ?? 1.0,
        gamma: opts.gamma ?? 0.0,
    };
    let lattice;
    let geometryLabel;

    if (opts.input) {
        const raw = fs.readFileSync(opts.input, 'utf8');
        const doc = importJSON(raw);
        lattice = new Lattice(doc.grid.pitch, doc.grid.snap, doc.grid.extent);
        for (const mg of doc.magnets) {
            lattice.add(mg.cell, mg.theta, mg.id);
        }
        // CLI flags override file params only when explicitly provided
        params.k = opts.k ?? doc.params.k;
        params.m = opts.m ?? doc.params.m;
        params.I = opts.I ?? doc.params.I;
        params.gamma = opts.gamma ?? doc.params.gamma;
        geometryLabel = path.basename(opts.input, path.extname(opts.input));
    } else if (opts.preset) {
        lattice = parsePreset(opts.preset);
        geometryLabel = opts.preset;
    } else {
        // Default 2-magnet demo matching src/main.js
        lattice = new Lattice(48, true, 8);
        lattice.add([-1, 0], 0.6);
        lattice.add([1, 0], Math.PI - 0.6);
        geometryLabel = 'default-dimer';
    }

    if (opts.init === 'random') {
        const rng = createPrng(opts.seed ?? 1);
        const theta = new Float64Array(lattice.count);
        for (let i = 0; i < lattice.count; i++) theta[i] = (rng() * 2 - 1) * Math.PI;
        lattice.setAngles(theta);
    }

    return {lattice, params, geometryLabel};
}

/** Execute a deterministic time-integration simulation. */
export function runSimulate(opts) {
    const {lattice, params, geometryLabel} = loadArrangement(opts);
    const n = lattice.count;
    const positions = lattice.cellPositions();
    const pairs = buildPairs(positions, params);
    const h = opts.h ?? 0.02;
    const steps = opts.steps ?? 5000;
    const sampleEvery = Math.max(1, opts.sampleEvery ?? 10);
    const method = opts.integrator ?? 'verlet';

    let state = {theta: lattice.angles(), thetaDot: new Float64Array(n)};
    const U0 = energy(state.theta, pairs);
    const T0 = kinetic(state.thetaDot, params.I);
    const E0 = T0 + U0;

    let maxAbsDE = 0;
    let maxAbsDEFirstHalf = 0;
    let newtonFailures = 0;
    let maxNewtonIters = 0;

    const timeseries = [];
    const recordSample = (k) => {
        const U = energy(state.theta, pairs);
        const T = kinetic(state.thetaDot, params.I);
        const E = T + U;
        const L = angularMomentum(state.thetaDot, params.I);
        const dE_rel = (E - E0) / Math.max(Math.abs(E0), 1e-12);
        const tau = torque(state.theta, pairs, n);
        let maxTorque = 0;
        for (let i = 0; i < n; i++) maxTorque = Math.max(maxTorque, Math.abs(tau[i]));
        const desc = describeState(state.theta, positions);
        timeseries.push({
            step: k,
            t: k * h,
            E,
            T,
            U,
            L,
            dE_rel,
            maxTorque,
            netMoment: desc.netMoment,
            circulation: desc.circulation,
            staggered: desc.staggered,
        });
    };

    recordSample(0);
    const diagCb = (d) => {
        if (!d.converged) newtonFailures++;
        if (d.iterations > maxNewtonIters) maxNewtonIters = d.iterations;
    };

    for (let k = 1; k <= steps; k++) {
        state = step(state, pairs, params, h, method, {diagnostics: diagCb});
        const E = kinetic(state.thetaDot, params.I) + energy(state.theta, pairs);
        const absDE = Math.abs((E - E0) / Math.max(Math.abs(E0), 1e-12));
        if (absDE > maxAbsDE) maxAbsDE = absDE;
        if (k <= steps / 2 && absDE > maxAbsDEFirstHalf) maxAbsDEFirstHalf = absDE;
        if (k % sampleEvery === 0 || k === steps) {
            recordSample(k);
        }
    }

    lattice.setAngles(state.theta);
    const last = timeseries[timeseries.length - 1];
    const summary = {
        geometry: geometryLabel,
        N: n,
        seed: opts.seed ?? 1,
        integrator: method,
        h,
        steps,
        k: params.k,
        m: params.m,
        I: params.I,
        gamma: params.gamma,
        E0,
        Ef: last.E,
        Tf: last.T,
        Uf: last.U,
        maxAbsDE,
        maxAbsDEFirstHalf,
        newtonFailures,
        maxNewtonIters,
        finalMaxTorque: last.maxTorque,
        netMoment: last.netMoment,
        circulation: last.circulation,
        staggered: last.staggered,
    };

    return {
        timeseries,
        summary,
        finalJSON: exportJSON(lattice, params),
    };
}

/** Relax an arrangement to equilibrium and compute normal modes. */
export function runRelax(opts) {
    const {lattice, params, geometryLabel} = loadArrangement(opts);
    const n = lattice.count;
    const positions = lattice.cellPositions();
    const pairs = buildPairs(positions, params);

    const rel = relax(lattice.angles(), pairs, n);
    lattice.setAngles(rel.theta);
    const modes = analyze(rel.theta, pairs, n, params);
    const desc = describeState(rel.theta, positions);
    const U = energy(rel.theta, pairs);

    const modesDoc = {
        geometry: geometryLabel,
        N: n,
        params,
        iterations: rel.iterations,
        gradNorm: rel.gradNorm,
        energy: U,
        theta: Array.from(rel.theta),
        values: Array.from(modes.values),
        omega2: Array.from(modes.omega2),
        omega: Array.from(modes.omega),
        H: modes.H.map((row) => Array.from(row)),
        C: modes.C.map((row) => Array.from(row)),
        modes: modes.modes.map((v) => Array.from(v)),
        ...desc,
    };

    return {
        modesDoc,
        relaxedJSON: exportJSON(lattice, params),
    };
}

/** Run MinimaSweep, optional BasinAnalysis + warm-start relinking, and export landscape data. */
export function runLandscape(opts) {
    const {lattice, params, geometryLabel} = loadArrangement(opts);
    const n = lattice.count;
    const positions = lattice.cellPositions();
    const pairs = buildPairs(positions, params);
    const seed = opts.seed ?? 1;
    const rng = createPrng(seed);

    const starts = opts.starts ?? 200;
    const matchTol = opts.matchTol ?? 1e-4;
    const sw = new MinimaSweep(positions, pairs, n, {
        starts,
        matchTol,
        random: rng,
    });
    while (!sw.finished) sw.runOne();

    let catalog = sw.catalog;
    let randomStarts = sw.randomDone;
    let warmNewStates = 0;
    let relinkedCount = 0;

    if (opts.basins) {
        const ba = new BasinAnalysis(positions, pairs, n, catalog, {
            randomDirs: opts.randomDirs ?? 8,
            bisectTol: opts.bisectTol ?? 5e-3,
            spotChecks: opts.spotChecks ?? 4,
            barrierSamples: opts.barrierSamples ?? 32,
            matchTol,
            random: rng,
        });
        while (!ba.finished) ba.runOne();

        if (ba.seeds.length > 0) {
            const before = catalog.length;
            const warm = new MinimaSweep(positions, pairs, n, {
                starts: ba.seeds.length,
                catalog,
                randomStarts,
                seeds: ba.seeds,
                matchTol,
                random: rng,
            });
            while (!warm.finished) warm.runOne();
            catalog = warm.catalog;
            warmNewStates = catalog.length - before;
            relinkedCount = relinkBasinTargets(catalog, latticeSymmetries(positions), matchTol);
        }
    }

    const graph = transitionGraph(catalog);
    const states = catalog.map((e) => {
        const bf = basinFraction(e, randomStarts);
        const omegaMin =
            e.lambdaMin >= 0
                ? Math.sqrt(e.lambdaMin / params.I)
                : -Math.sqrt(-e.lambdaMin / params.I);
        return {
            geometry: geometryLabel,
            N: n,
            seed,
            stateId: e.id,
            energy: e.energy,
            lambdaMin: e.lambdaMin,
            omegaMin,
            saddle: !!e.saddle,
            soft: !!e.soft,
            orbit: e.orbit,
            hits: e.hits,
            randomHits: e.randomHits ?? 0,
            randomStarts,
            basinShare: bf ? bf.p : null,
            basinShareErr: bf ? bf.err : null,
            ballVolFrac: e.basin ? (e.basin.volumeFraction ?? null) : null,
            minSingleRadius: e.basin ? (e.basin.minSingleRadius ?? null) : null,
            minModeRadius: e.basin ? (e.basin.minModeRadius ?? null) : null,
            meanRandomRadius: e.basin ? (e.basin.meanRandomRadius ?? null) : null,
            nonMonotoneRays: e.basin ? (e.basin.nonMonotone ?? 0) : 0,
            netMoment: e.netMoment,
            circulation: e.circulation,
            staggered: e.staggered,
        };
    });

    const summary = {
        geometry: geometryLabel,
        N: n,
        seed,
        starts,
        randomStarts,
        catalogSize: catalog.length,
        saddles: sw.saddles,
        unconverged: sw.unconverged,
        warmNewStates,
        relinkedCount,
        groundEnergy: catalog.length ? catalog[0].energy : null,
        groundLambdaMin: catalog.length ? catalog[0].lambdaMin : null,
        groundBasinShare: states.length ? states[0].basinShare : null,
        edgeCount: graph.edges.length,
    };

    return {
        states,
        summary,
        graph,
        catalogJSON: exportJSON(lattice, params, {catalog: {randomStarts, entries: catalog}}),
        edgesCSV: transitionGraphToCSV(graph),
        graphDOT: transitionGraphToDOT(graph),
    };
}

/** Serialize an array of flat objects as jsonl, csv, or json. */
export function formatRows(rows, format = 'jsonl') {
    if (format === 'json') return JSON.stringify(rows, null, 2) + '\n';
    if (format === 'csv') {
        if (!rows.length) return '';
        const cols = Object.keys(rows[0]);
        const esc = (v) => {
            if (v === null || v === undefined) return '';
            const s = String(v);
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const lines = [cols.join(',')];
        for (const row of rows) lines.push(cols.map((c) => esc(row[c])).join(','));
        return lines.join('\n') + '\n';
    }
    return rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
}

/** Collect git provenance (best-effort, never throws). */
export function getGitMeta() {
    try {
        const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
            cwd: EXP_DIR,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        const status = execFileSync('git', ['status', '--porcelain'], {
            cwd: EXP_DIR,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
        }).trim();
        return {commit: sha, dirty: status.length > 0};
    } catch {
        return {commit: null, dirty: null};
    }
}

/** Write run-meta.json provenance manifest into outDir. */
export function writeRunMeta(outDir, meta) {
    fs.mkdirSync(outDir, {recursive: true});
    const full = {
        timestamp: new Date().toISOString(),
        nodeVersion: process.version,
        git: getGitMeta(),
        ...meta,
    };
    fs.writeFileSync(path.join(outDir, 'run-meta.json'), JSON.stringify(full, null, 2) + '\n');
}
