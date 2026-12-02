#!/usr/bin/env node
// Headless CLI for the Magnet Lattice experiment.
// Usage: node tools/cli.mjs <subcommand> [options]

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {Worker} from 'node:worker_threads';
import {fileURLToPath} from 'node:url';

import {
    runSimulate,
    runRelax,
    runLandscape,
    formatRows,
    writeRunMeta,
} from './runner.mjs';
import {deriveSeed} from '../src/math/prng.js';
import {renderWithPlaywright, verifyWithPlaywright} from './render-pw.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');

const USAGE = `Magnet Lattice CLI

Usage:
  node tools/cli.mjs <subcommand> [options]

Subcommands:
  simulate (run)   Integrate a lattice forward in time (verlet | variational)
  relax            Relax to equilibrium and compute normal modes
  landscape        Run MinimaSweep + optional BasinAnalysis & transition graph
  sweep            Run a parallel parameter/geometry sweep from --config JSON
  render           Capture PNG snapshots via Playwright headless Chromium
  verify           Run determinism, physics invariant, and optional Playwright parity checks

Common options:
  --input <path>         Input arrangement JSON file
  --preset <spec>        Preset geometry (square:3, rect:4x2, ring:6, tri:3, :vac=0,2)
  --config <path>        JSON job/sweep configuration file
  --k <num>              Dipole coupling constant (default 1.0)
  --m <num>              Dipole strength magnitude (default 1.0)
  --I <num>              Moment of inertia (default 1.0)
  --gamma <num>          Viscous damping coefficient (default 0.0)
  --h <num>              Integration timestep (default 0.02)
  --integrator <name>    verlet | variational (default verlet)
  --steps <int>          Integration steps (default 5000)
  --sample-every <int>   Time-series sampling stride (default 10)
  --init <mode>          file | random (for simulate)
  --starts <int>         MinimaSweep starts (default 200)
  --basins               Enable BasinAnalysis + warm-start relinking
  --random-dirs <int>    Random unit rays per state (default 8)
  --bisect-tol <num>     Bisection tolerance in radians (default 0.005)
  --spot-checks <int>    Monotonicity spot-check probes per ray (default 4)
  --barrier-samples <n>  Samples along ray for barrier upper bound (default 32)
  --match-tol <num>      Symmetry equivalence tolerance (default 1e-4)
  --seed <int>           PRNG uint32 seed (default 1)
  --concurrency <int>    Worker thread pool size for sweep (default CPU count)
  --out <dir>            Output directory (default ./results/<run-id>)
  --format <fmt>         jsonl | csv | json (default jsonl)
  --headless <bool>      Playwright headless mode (default true)
  --playwright           Require Playwright parity check during verify
  --timeout <ms>         Timeout in milliseconds (default 60000)
  --quiet                Suppress progress output on stderr
  --help, -h             Show this help message
`;

const numOpt = (v, name) => {
    if (v === undefined) return undefined;
    const n = Number(v);
    if (!Number.isFinite(n)) throw new UsageError(`--${name} must be a finite number (got "${v}")`);
    return n;
};

const intOpt = (v, name, min = 0) => {
    if (v === undefined) return undefined;
    const n = Number(v);
    if (!Number.isInteger(n) || n < min) {
        throw new UsageError(`--${name} must be an integer >= ${min} (got "${v}")`);
    }
    return n;
};

const boolOpt = (v, dflt) => {
    if (v === undefined) return dflt;
    if (v === true || v === 'true' || v === '1') return true;
    if (v === false || v === 'false' || v === '0') return false;
    throw new UsageError(`Invalid boolean value "${v}"`);
};

class UsageError extends Error {}
class VerifyError extends Error {}

function defaultOutDir(subcmd) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    return path.join(EXP_DIR, 'results', `${subcmd}-${stamp}`);
}

function log(quiet, msg) {
    if (!quiet) process.stderr.write(msg + '\n');
}

function extFor(format) {
    return format === 'csv' ? 'csv' : format === 'json' ? 'json' : 'jsonl';
}

function parseCli(argv) {
    const {values, positionals} = parseArgs({
        args: argv,
        allowPositionals: true,
        options: {
            help: {type: 'boolean', short: 'h'},
            input: {type: 'string'},
            preset: {type: 'string'},
            config: {type: 'string'},
            k: {type: 'string'},
            m: {type: 'string'},
            I: {type: 'string'},
            gamma: {type: 'string'},
            h: {type: 'string'},
            integrator: {type: 'string'},
            steps: {type: 'string'},
            'sample-every': {type: 'string'},
            init: {type: 'string'},
            starts: {type: 'string'},
            basins: {type: 'boolean'},
            'random-dirs': {type: 'string'},
            'bisect-tol': {type: 'string'},
            'spot-checks': {type: 'string'},
            'barrier-samples': {type: 'string'},
            'match-tol': {type: 'string'},
            seed: {type: 'string'},
            concurrency: {type: 'string'},
            out: {type: 'string'},
            format: {type: 'string'},
            headless: {type: 'string'},
            playwright: {type: 'boolean'},
            timeout: {type: 'string'},
            quiet: {type: 'boolean'},
        },
    });
    return {subcmd: positionals[0], values};
}

function buildOpts(values) {
    const format = values.format ?? 'jsonl';
    if (!['jsonl', 'csv', 'json'].includes(format)) {
        throw new UsageError(`--format must be jsonl, csv, or json (got "${format}")`);
    }
    const integrator = values.integrator ?? 'verlet';
    if (!['verlet', 'variational'].includes(integrator)) {
        throw new UsageError(`--integrator must be verlet or variational (got "${integrator}")`);
    }
    return {
        input: values.input,
        preset: values.preset,
        config: values.config,
        k: numOpt(values.k, 'k'),
        m: numOpt(values.m, 'm'),
        I: numOpt(values.I, 'I'),
        gamma: numOpt(values.gamma, 'gamma'),
        h: numOpt(values.h, 'h'),
        integrator,
        steps: intOpt(values.steps, 'steps', 1),
        sampleEvery: intOpt(values['sample-every'], 'sample-every', 1),
        init: values.init,
        starts: intOpt(values.starts, 'starts', 1),
        basins: !!values.basins,
        randomDirs: intOpt(values['random-dirs'], 'random-dirs', 0),
        bisectTol: numOpt(values['bisect-tol'], 'bisect-tol'),
        spotChecks: intOpt(values['spot-checks'], 'spot-checks', 0),
        barrierSamples: intOpt(values['barrier-samples'], 'barrier-samples', 1),
        matchTol: numOpt(values['match-tol'], 'match-tol'),
        seed: intOpt(values.seed, 'seed', 0),
        concurrency: intOpt(values.concurrency, 'concurrency', 1),
        out: values.out,
        format,
        headless: boolOpt(values.headless, true),
        playwright: !!values.playwright,
        timeout: intOpt(values.timeout, 'timeout', 100) ?? 60000,
        quiet: !!values.quiet,
    };
}

/** Run an array of worker jobs with bounded concurrency. */
async function runWorkerPool(jobs, concurrency, timeoutMs, quiet) {
    const results = new Array(jobs.length);
    let next = 0;
    let completed = 0;
    const workerUrl = new URL('./worker.mjs', import.meta.url);

    const runOne = (job) =>
        new Promise((resolve, reject) => {
            const w = new Worker(workerUrl, {workerData: job});
            const timer = setTimeout(() => {
                w.terminate();
                reject(new Error(`Worker job #${job.index} timed out after ${timeoutMs}ms`));
            }, timeoutMs);
            w.on('message', (msg) => {
                clearTimeout(timer);
                if (msg.ok) resolve(msg.result);
                else reject(new Error(`Worker job #${msg.index} failed: ${msg.error}`));
            });
            w.on('error', (err) => {
                clearTimeout(timer);
                reject(err);
            });
            w.on('exit', (code) => {
                clearTimeout(timer);
                if (code !== 0) reject(new Error(`Worker exited with code ${code}`));
            });
        });

    const workers = Array.from({length: Math.min(concurrency, jobs.length)}, async () => {
        while (next < jobs.length) {
            const idx = next++;
            const res = await runOne(jobs[idx]);
            results[idx] = res;
            completed++;
            log(quiet, `[sweep] ${completed}/${jobs.length} completed`);
        }
    });

    await Promise.all(workers);
    return results;
}

function expandSweepConfig(cfg) {
    const jobKind = cfg.job ?? 'landscape';
    const geometries = Array.isArray(cfg.geometries) && cfg.geometries.length ? cfg.geometries : ['square:2'];
    const p = cfg.params ?? {};
    const ks = Array.isArray(p.k) ? p.k : [p.k ?? 1.0];
    const ms = Array.isArray(p.m) ? p.m : [p.m ?? 1.0];
    const Is = Array.isArray(p.I) ? p.I : [p.I ?? 1.0];
    const gammas = Array.isArray(p.gamma) ? p.gamma : [p.gamma ?? 0.0];
    const hs = Array.isArray(cfg.simulate?.h) ? cfg.simulate.h : [cfg.simulate?.h ?? 0.02];
    const integrators = Array.isArray(cfg.simulate?.integrator)
        ? cfg.simulate.integrator
        : [cfg.simulate?.integrator ?? 'verlet'];
    const seeds = Array.isArray(cfg.seeds) && cfg.seeds.length ? cfg.seeds : [1];

    const jobs = [];
    let index = 0;
    for (const geom of geometries) {
        for (const k of ks) {
            for (const m of ms) {
                for (const I of Is) {
                    for (const gamma of gammas) {
                        for (const h of hs) {
                            for (const integrator of integrators) {
                                for (const baseSeed of seeds) {
                                    const isFile = geom.endsWith('.json') && fs.existsSync(geom);
                                    const opts = {
                                        input: isFile ? geom : undefined,
                                        preset: isFile ? undefined : geom,
                                        k,
                                        m,
                                        I,
                                        gamma,
                                        h,
                                        integrator,
                                        steps: cfg.simulate?.steps ?? 5000,
                                        sampleEvery: cfg.simulate?.sampleEvery ?? 10,
                                        init: cfg.simulate?.init,
                                        starts: cfg.landscape?.starts ?? 200,
                                        basins: !!cfg.landscape?.basins,
                                        randomDirs: cfg.landscape?.randomDirs ?? 8,
                                        bisectTol: cfg.landscape?.bisectTol ?? 5e-3,
                                        spotChecks: cfg.landscape?.spotChecks ?? 4,
                                        barrierSamples: cfg.landscape?.barrierSamples ?? 32,
                                        matchTol: cfg.landscape?.matchTol ?? 1e-4,
                                        seed: deriveSeed(baseSeed, index),
                                    };
                                    jobs.push({jobKind, opts, index});
                                    index++;
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    return {jobKind, jobs};
}

async function cmdVerify(opts) {
    const checks = [];
    const check = (name, ok, detail = '') => {
        checks.push({name, ok, detail});
        log(opts.quiet, `[verify] ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
    };

    // 1. Determinism check: identical seed produces byte-identical landscape states
    const a = runLandscape({preset: 'square:2', starts: 30, basins: true, randomDirs: 4, seed: 42});
    const b = runLandscape({preset: 'square:2', starts: 30, basins: true, randomDirs: 4, seed: 42});
    const same = formatRows(a.states, 'jsonl') === formatRows(b.states, 'jsonl');
    check('determinism: landscape same-seed byte equality', same);

    // 2. Symplectic energy conservation for both verlet and variational
    for (const method of ['verlet', 'variational']) {
        const sim = runSimulate({
            preset: 'rect:2x1',
            integrator: method,
            h: 0.01,
            steps: 10000,
            sampleEvery: 1000,
            init: 'random',
            seed: 7,
        });
        const bounded = sim.summary.maxAbsDE < 1e-3;
        const nonSecular = sim.summary.maxAbsDE <= 2 * sim.summary.maxAbsDEFirstHalf + 1e-12;
        const noNewtonFail = sim.summary.newtonFailures === 0;
        check(
            `symplectic (${method}): bounded non-secular energy drift`,
            bounded && nonSecular && noNewtonFail,
            `maxAbsDE=${sim.summary.maxAbsDE.toExponential(2)}, newtonFail=${sim.summary.newtonFailures}`,
        );
    }

    // 3. Analytical 2-magnet ground state & modes
    const rel = runRelax({preset: 'rect:2x1'});
    const modesOk =
        Math.abs(rel.modesDoc.energy - -2) < 1e-9 &&
        Math.abs(rel.modesDoc.omega[0] - 1) < 1e-6 &&
        Math.abs(rel.modesDoc.omega[1] - Math.sqrt(3)) < 1e-6;
    check(
        'analytic 2-magnet equilibrium & normal modes',
        modesOk,
        `U=${rel.modesDoc.energy.toFixed(6)}, omega=[${rel.modesDoc.omega.map((w) => w.toFixed(4)).join(', ')}]`,
    );

    // 4. Optional Playwright live-page parity check
    const pwRes = await verifyWithPlaywright({
        headless: opts.headless,
        timeout: opts.timeout,
        required: opts.playwright,
    });
    if (pwRes.skipped) {
        log(opts.quiet, `[verify] SKIP playwright parity (${pwRes.reason})`);
    } else {
        check('playwright live-page parity (Node vs window.__ml)', pwRes.ok, pwRes.detail);
    }

    const failed = checks.filter((c) => !c.ok);
    if (failed.length) {
        throw new VerifyError(`${failed.length} verification check(s) failed`);
    }
    return {checks};
}

async function main() {
    const t0 = Date.now();
    const {subcmd, values} = parseCli(process.argv.slice(2));
    if (values.help || !subcmd) {
        process.stdout.write(USAGE);
        process.exit(subcmd ? 0 : 1);
    }

    const opts = buildOpts(values);
    const outDir = opts.out ?? defaultOutDir(subcmd);

    if (subcmd === 'simulate' || subcmd === 'run') {
        fs.mkdirSync(outDir, {recursive: true});
        const res = runSimulate(opts);
        const ext = extFor(opts.format);
        fs.writeFileSync(path.join(outDir, `timeseries.${ext}`), formatRows(res.timeseries, opts.format));
        fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(res.summary, null, 2) + '\n');
        fs.writeFileSync(path.join(outDir, 'final-state.json'), res.finalJSON + '\n');
        writeRunMeta(outDir, {subcmd, opts, wallTimeMs: Date.now() - t0, exitCode: 0});
        log(opts.quiet, `[simulate] wrote ${res.timeseries.length} samples to ${outDir}`);
        if (res.summary.newtonFailures > 0) {
            throw new VerifyError(`Newton failed to converge on ${res.summary.newtonFailures} step(s)`);
        }
        return;
    }

    if (subcmd === 'relax') {
        fs.mkdirSync(outDir, {recursive: true});
        const res = runRelax(opts);
        fs.writeFileSync(path.join(outDir, 'modes.json'), JSON.stringify(res.modesDoc, null, 2) + '\n');
        fs.writeFileSync(path.join(outDir, 'relaxed-state.json'), res.relaxedJSON + '\n');
        writeRunMeta(outDir, {subcmd, opts, wallTimeMs: Date.now() - t0, exitCode: 0});
        log(opts.quiet, `[relax] U=${res.modesDoc.energy.toFixed(6)}, |grad|=${res.modesDoc.gradNorm.toExponential(2)} -> ${outDir}`);
        return;
    }

    if (subcmd === 'landscape') {
        fs.mkdirSync(outDir, {recursive: true});
        const res = runLandscape(opts);
        const ext = extFor(opts.format);
        fs.writeFileSync(path.join(outDir, `states.${ext}`), formatRows(res.states, opts.format));
        fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(res.summary, null, 2) + '\n');
        fs.writeFileSync(path.join(outDir, 'catalog.json'), res.catalogJSON + '\n');
        fs.writeFileSync(path.join(outDir, 'edges.csv'), res.edgesCSV);
        fs.writeFileSync(path.join(outDir, 'graph.dot'), res.graphDOT);
        writeRunMeta(outDir, {subcmd, opts, wallTimeMs: Date.now() - t0, exitCode: 0});
        log(
            opts.quiet,
            `[landscape] ${res.summary.catalogSize} state(s), ${res.summary.edgeCount} edge(s) -> ${outDir}`,
        );
        return;
    }

    if (subcmd === 'sweep') {
        if (!opts.config) throw new UsageError('sweep requires --config <path>');
        const cfg = JSON.parse(fs.readFileSync(opts.config, 'utf8'));
        const format = values.format ?? cfg.format ?? 'jsonl';
        const concurrency = opts.concurrency ?? cfg.concurrency ?? os.cpus().length;
        const {jobKind, jobs} = expandSweepConfig(cfg);
        fs.mkdirSync(outDir, {recursive: true});
        log(opts.quiet, `[sweep] launching ${jobs.length} ${jobKind} job(s) with concurrency=${concurrency}`);
        const results = await runWorkerPool(jobs, concurrency, opts.timeout, opts.quiet);
        const ext = extFor(format);

        if (jobKind === 'landscape') {
            const allStates = results.flatMap((r) => r.states);
            const allSummaries = results.map((r) => r.summary);
            fs.writeFileSync(path.join(outDir, `states.${ext}`), formatRows(allStates, format));
            fs.writeFileSync(path.join(outDir, `summary.${ext}`), formatRows(allSummaries, format));
        } else if (jobKind === 'simulate') {
            const allSummaries = results.map((r) => r.summary);
            fs.writeFileSync(path.join(outDir, `summary.${ext}`), formatRows(allSummaries, format));
        } else {
            const allDocs = results.map((r) => r.modesDoc);
            fs.writeFileSync(path.join(outDir, 'modes-batch.json'), JSON.stringify(allDocs, null, 2) + '\n');
        }
        writeRunMeta(outDir, {subcmd, config: cfg, jobCount: jobs.length, concurrency, wallTimeMs: Date.now() - t0, exitCode: 0});
        log(opts.quiet, `[sweep] finished ${jobs.length} job(s) -> ${outDir}`);
        return;
    }

    if (subcmd === 'render') {
        fs.mkdirSync(outDir, {recursive: true});
        const files = await renderWithPlaywright({
            input: opts.input,
            preset: opts.preset,
            outDir,
            headless: opts.headless,
            timeout: opts.timeout,
        });
        writeRunMeta(outDir, {subcmd, opts, files, wallTimeMs: Date.now() - t0, exitCode: 0});
        log(opts.quiet, `[render] captured ${files.length} figure(s) -> ${outDir}`);
        return;
    }

    if (subcmd === 'verify') {
        const report = await cmdVerify(opts);
        if (opts.out) {
            fs.mkdirSync(outDir, {recursive: true});
            fs.writeFileSync(path.join(outDir, 'verify-report.json'), JSON.stringify(report, null, 2) + '\n');
            writeRunMeta(outDir, {subcmd, opts, wallTimeMs: Date.now() - t0, exitCode: 0});
        }
        return;
    }

    throw new UsageError(`Unknown subcommand "${subcmd}"`);
}

main().catch((err) => {
    if (err instanceof UsageError) {
        process.stderr.write(`Usage error: ${err.message}\n`);
        process.exit(1);
    }
    if (err instanceof VerifyError) {
        process.stderr.write(`Verification error: ${err.message}\n`);
        process.exit(2);
    }
    process.stderr.write(`Runtime error: ${err?.message ?? String(err)}\n`);
    process.exit(3);
});
