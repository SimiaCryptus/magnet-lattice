# Magnet Lattice — Headless CLI and Automation Plan

## 1. Architecture & Runtime Strategy

### 1.1 Browser Dependency Audit

A complete audit of `experiments/magnet-lattice/src/` reveals a clean separation between physics/math modules and browser UI modules:

| Module                    | Browser / DOM Dependencies                                                                             | Pure Node.js Ready? |
| :------------------------ | :----------------------------------------------------------------------------------------------------- | :------------------ |
| `src/math/linalg.js`      | None (`Float64Array`, `Int32Array`, `Math`)                                                            | **Yes**             |
| `src/model/lattice.js`    | None (`Float64Array`, `Math`)                                                                          | **Yes**             |
| `src/model/physics.js`    | None (`Float64Array`, `Math`)                                                                          | **Yes**             |
| `src/model/integrator.js` | None (`Float64Array`, `Math`)                                                                          | **Yes**             |
| `src/model/analysis.js`   | None (`performance.now` guarded with `Date.now` fallback; injectable `opts.random`)                    | **Yes**             |
| `src/io/serialize.js`     | None (`JSON.parse` / `JSON.stringify`)                                                                 | **Yes**             |
| `src/ui/canvas.js`        | `HTMLCanvasElement`, `CanvasRenderingContext2D`, `window.devicePixelRatio`, `ResizeObserver`, `window` | No (Canvas 2D)      |
| `src/ui/heatmap.js`       | `HTMLCanvasElement`, `CanvasRenderingContext2D`, `getBoundingClientRect()`                             | No (Canvas 2D)      |
| `src/ui/graph.js`         | `HTMLCanvasElement`, `CanvasRenderingContext2D`, `getBoundingClientRect()`                             | No (Canvas 2D)      |
| `src/main.js`             | `document`, `window`, `localStorage`, `requestAnimationFrame`, `location.reload`, `window.__ml`        | No (App Shell)      |

All 40 existing unit tests (`node test/run.js`) already execute `linalg.js`, `lattice.js`, `physics.js`, `integrator.js`, `analysis.js`, and `serialize.js` directly in Node.js without any polyfills.

### 1.2 Recommended Strategy: Hybrid (Pure Node.js Engine + Playwright Verifier/Renderer)

- **Primary Compute Engine (Pure Node.js + `node:worker_threads`):** Directly imports `src/model/*`, `src/math/linalg.js`, and `src/io/serialize.js` to execute dynamics (`simulate`), equilibrium/mode computation (`relax`), landscape/basin mapping (`landscape`), and multi-core batch sweeps (`sweep`).
- **Secondary Visual & Parity Harness (Playwright Headless Chromium):** Used only for `render` (capturing publication-grade PNGs of `#scene`, `#heatmap`, `#spectrum`, and `#graph` with pixel-exact UI parity) and `verify` (confirming identical numerical outputs between Node.js and the live browser app via `window.__ml`).

| Strategy                 | Throughput                                                    | Refactoring Effort               | GPU Support              | Visual / UI Parity                           |
| :----------------------- | :------------------------------------------------------------ | :------------------------------- | :----------------------- | :------------------------------------------- |
| Pure Node.js             | **Highest** (native V8 + `worker_threads`, zero DOM overhead) | Minimal (model already pure ES6) | N/A (CPU `Float64Array`) | None for Canvas plots                        |
| Playwright Only          | Low (browser launch + IPC overhead per run)                   | Minimal                          | N/A                      | Exact                                        |
| **Hybrid (Recommended)** | **Highest** for sweeps; fast enough for figures               | **Low** (1–2 small seams)        | N/A                      | **Exact** via Playwright `render` & `verify` |

---

## 2. Code Decoupling & Refactoring Plan

Because `src/model/`, `src/math/`, and `src/io/` are already browser-free ES modules, **zero breaking changes** to `index.html` or `src/main.js` are required. Only minimal, additive seams are needed:

1. **Deterministic PRNG utility (`src/math/prng.js` — new):**
    - Export `createPrng(seed)` implementing Mulberry32 or `xoshiro128**` returning a uniform `[0, 1)` generator compatible with `MinimaSweep` (`opts.random`) and `BasinAnalysis` (`opts.random`).
    - Optionally expose a seed input in `index.html` later without altering default behavior.
1. **Lattice generator helpers (`src/model/presets.js` — new):**
    - Pure functions building standard experimental geometries (`square(L)`, `rect(W, H)`, `ring(N, radius)`, `triangular(L)` with `snap = false`, and `withVacancies(lattice, indices)`), returning a `Lattice` instance. Can later be reused as UI presets in `src/main.js`.
1. **Structured graph/DOT/CSV serializers (`src/io/export-graph.js` — new):**
    - Pure functions `transitionGraphToDOT(graph)` and `transitionGraphToCSV(graph)` (aligning with the roadmap item in `notes.md`).
1. **Non-convergence diagnostic flag in `variationalStep()` (`src/model/integrator.js:60-108` — backward-compatible):**
    - Optionally attach `converged` / `newtonIters` metadata on the returned object (or an `opts.diagnostics` callback) so CLI runs can detect stiff-step Newton failures without changing the `{theta, thetaDot}` contract used by `src/main.js`.
1. **Playwright automation hook (`src/main.js:1339-1365` — additive):**
    - `window.__ml` already exposes `state`, `params`, `settings`, `lattice`, `renderer`, `mode`, `catalog`, `basinJob`, `sweep`, and `step`. Add two read/control helpers (`setMode`, `importDoc`, `selectCatalogEntry`, `computeModes`) to `window.__ml` so Playwright `render` and `verify` scripts do not depend on brittle DOM button clicks.
1. **Dependencies & `package.json` scripts:**
    - Core CLI uses built-in `node:util` (`parseArgs`), `node:fs`, `node:path`, `node:worker_threads`, and `node:crypto` (zero new runtime dependencies).
    - Add `playwright` as an optional `devDependency` only for `render` and `verify`.
    - Add scripts to `experiments/magnet-lattice/package.json`:

```json
{
    "scripts": {
        "cli": "node tools/cli.mjs",
        "cli:verify": "node tools/cli.mjs verify"
    }
}
```

---

## 3. CLI Specification

### 3.1 Invocation & Subcommands

```bash
node tools/cli.mjs <subcommand> [options]
# or via npm:
npm run cli -- <subcommand> [options]
```

| Subcommand               | Purpose                                                                                                         | Primary Outputs                                                                                           |
| :----------------------- | :-------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| `simulate` (alias `run`) | Integrate an arrangement forward in time using `verlet` or `variational`                                        | `timeseries.jsonl`/`.csv`, `summary.json`, `final-state.json`, `run-meta.json`                            |
| `relax`                  | Relax an arrangement via `relax()` and run `analyze()` normal-mode decomposition                                | `modes.json` (`H`, `C`, `values`, `omega`, `modes`, order parameters), `run-meta.json`                    |
| `landscape`              | Run `MinimaSweep`, optional `BasinAnalysis`, warm-start boundary sweep, and `relinkBasinTargets()`              | `catalog.json` (valid `exportJSON` doc), `states.jsonl`/`.csv`, `edges.csv`, `graph.dot`, `run-meta.json` |
| `sweep`                  | Execute a multi-parameter / multi-geometry / multi-seed batch defined in a JSON config using `worker_threads`   | `summary.jsonl`/`.csv`, per-job artifacts, `run-meta.json`                                                |
| `render`                 | Launch headless Playwright to render `#scene`, `#heatmap`, `#spectrum`, and/or `#graph` from a JSON arrangement | PNG snapshots (`scene.png`, `heatmap.png`, `spectrum.png`, `graph.png`)                                   |
| `verify`                 | Run determinism checks, physics invariants, and optional Node.js vs. Playwright `window.__ml` parity checks     | Structured pass/fail report (exit code `0` or `2`)                                                        |

### 3.2 Flag Reference Table

All physics and analysis flags map 1-to-1 to the parameters in [algorithm-and-math.md](./algorithm-and-math.md):

| Flag                      | Maps To                                                        | Type / Values              | Default              | Applies To                                 |
| :------------------------ | :------------------------------------------------------------- | :------------------------- | :------------------- | :----------------------------------------- |
| `--input <path>`          | Input arrangement JSON (`importJSON`)                          | file path                  | —                    | `simulate`, `relax`, `landscape`, `render` |
| `--preset <spec>`         | Geometry generator (`square:3`, `rect:4x2`, `ring:6`, `tri:3`) | string                     | —                    | `simulate`, `relax`, `landscape`           |
| `--config <path>`         | JSON job/sweep specification                                   | file path                  | —                    | All subcommands                            |
| `--k <num>`               | `params.k` (coupling constant)                                 | float $> 0$                | `1.0`                | `simulate`, `relax`, `landscape`           |
| `--m <num>`               | `params.m` (dipole moment magnitude)                           | float $> 0$                | `1.0`                | `simulate`, `relax`, `landscape`           |
| `--I <num>`               | `params.I` (moment of inertia)                                 | float $> 0$                | `1.0`                | `simulate`, `relax`, `landscape`           |
| `--gamma <num>`           | `params.gamma` (viscous damping)                               | float $\ge 0$              | `0.0`                | `simulate`                                 |
| `--h <num>`               | Integration timestep $h$                                       | float $> 0$                | `0.02`               | `simulate`                                 |
| `--integrator <name>`     | Stepper method                                                 | `verlet` \| `variational`  | `verlet`             | `simulate`                                 |
| `--steps <int>`           | Total integration steps                                        | integer $\ge 1$            | `5000`               | `simulate`                                 |
| `--sample-every <int>`    | Stride for time-series output                                  | integer $\ge 1$            | `10`                 | `simulate`                                 |
| `--starts <int>`          | `MinimaSweep` `opts.starts`                                    | integer $\ge 1$            | `200`                | `landscape`                                |
| `--basins`                | Enable `BasinAnalysis` + warm-start relink                     | boolean flag               | `false`              | `landscape`                                |
| `--random-dirs <int>`     | `BasinAnalysis` `opts.randomDirs`                              | integer $\ge 0$            | `8`                  | `landscape`                                |
| `--bisect-tol <num>`      | `BasinAnalysis` `opts.bisectTol`                               | float $> 0$                | `0.005`              | `landscape`                                |
| `--spot-checks <int>`     | `BasinAnalysis` `opts.spotChecks`                              | integer $\ge 0$            | `4`                  | `landscape`                                |
| `--barrier-samples <int>` | `BasinAnalysis` `opts.barrierSamples`                          | integer $\ge 1$            | `32`                 | `landscape`                                |
| `--match-tol <num>`       | `opts.matchTol` (equivalence tolerance)                        | float $> 0$                | `1e-4`               | `landscape`                                |
| `--seed <int>`            | PRNG seed for `createPrng(seed)`                               | uint32                     | `1`                  | `simulate`, `landscape`, `sweep`           |
| `--concurrency <int>`     | `worker_threads` pool size                                     | integer $\ge 1$            | CPU count            | `sweep`                                    |
| `--out <dir>`             | Output directory path                                          | directory path             | `./results/<run-id>` | All subcommands                            |
| `--format <fmt>`          | Tabular output format                                          | `jsonl` \| `csv` \| `json` | `jsonl`              | `simulate`, `landscape`, `sweep`           |
| `--headless <bool>`       | Playwright headless browser mode                               | boolean                    | `true`               | `render`, `verify`                         |
| `--timeout <ms>`          | Per-job or Playwright timeout (ms)                             | integer $> 0$              | `60000`              | `sweep`, `render`, `verify`                |
| `--quiet`                 | Suppress progress logs on `stderr`                             | boolean flag               | `false`              | All subcommands                            |

### 3.3 Example `sweep` Config Schema

```json
{
    "job": "landscape",
    "geometries": ["square:2", "square:3", "square:4", "rect:4x2"],
    "params": {
        "k": [1.0],
        "m": [1.0],
        "I": [1.0]
    },
    "landscape": {
        "starts": 1000,
        "basins": true,
        "randomDirs": 32,
        "bisectTol": 0.002,
        "spotChecks": 6,
        "barrierSamples": 64
    },
    "seeds": [101, 102, 103, 104, 105],
    "concurrency": 4,
    "format": "jsonl"
}
```

### 3.4 Standard Exit Codes

- `0` — Success (all jobs or verification assertions passed).
- `1` — Usage / CLI flag / config schema validation error.
- `2` — Verification or numerical invariant failure (e.g., energy drift bound violated, parity mismatch, Newton divergence).
- `3` — Runtime / I/O / Playwright launch or timeout error.

---

## 4. Determinism, Reproducibility & Observability

1. **Seeded PRNG injection:** Every CLI subcommand constructs a deterministic generator `const rng = createPrng(seed)` and passes `{random: rng}` to `MinimaSweep` and `BasinAnalysis`, as well as to any randomized initial-angle generator in `simulate` (`--init random`). For `sweep` jobs, each `(geometry, paramCombo, seed)` task derives an independent sub-seed deterministically from `(jobIndex, seed)` so worker scheduling order never affects numerical outputs.
1. **Wall-clock independence:** Unlike `src/main.js` (which slices `MinimaSweep.runFor(25)` and `BasinAnalysis.runFor(25)` against `performance.now()`), the CLI drives `while (!job.finished) job.runOne();` synchronously inside each worker, eliminating all wall-clock timing dependence. Simulation steps use exact fixed `h` without frame-delta scaling.
1. **Run manifest (`run-meta.json`):** Every invocation writes a `run-meta.json` in `--out` containing:
    - `runId`, ISO-8601 `timestamp`, `gitCommit` (SHA + dirty flag), `nodeVersion`, `playwrightVersion` (if used),
    - exact CLI arguments and resolved config payload,
    - `wallTimeMs`, per-stage timings, and `exitCode`.

---

## 5. Data Output Schema

### 5.1 Directory Layout

```text
experiments/magnet-lattice/
  tools/
    cli.mjs               # Entrypoint & argument parser
    worker.mjs            # worker_threads task executor for sweep
    render-pw.mjs         # Playwright snapshot & parity runner
  results/                # Git-ignored batch output root
    <run-id>/
      run-meta.json       # Provenance & full parameter payload
      timeseries.jsonl    # (simulate) per-sample dynamical observables
      summary.jsonl       # (simulate / sweep) one row per run or state
      catalog.json        # (landscape) standard magnet-lattice v1 JSON
      states.jsonl        # (landscape) flattened per-state metrics
      edges.csv           # (landscape) transition graph edge list
      graph.dot           # (landscape) Graphviz DOT transition graph
      figures/            # (render) scene.png, heatmap.png, spectrum.png, graph.png
```

Add `experiments/magnet-lattice/results/` to `.gitignore` so large sweep dumps are never committed.

### 5.2 Time-Series Row Schema (`timeseries.jsonl` / `.csv`)

| Field         | Type    | Description                                                           |
| :------------ | :------ | :-------------------------------------------------------------------- |
| `step`        | integer | Discrete step index $k$                                               |
| `t`           | float   | Simulation time $k \cdot h$                                           |
| `E`           | float   | Total mechanical energy $T + U$                                       |
| `T`           | float   | Kinetic energy $\frac{1}{2}I\sum \dot{\theta}_i^2$                    |
| `U`           | float   | Potential energy $U(\boldsymbol{\theta})$                             |
| `L`           | float   | Total spin angular momentum $I\sum \dot{\theta}_i$                    |
| `dE_rel`      | float   | Relative energy drift $(E - E_0) / \max(\lvert E_0 \rvert, 10^{-12})$ |
| `maxTorque`   | float   | $\max_i \lvert\tau_i(\boldsymbol{\theta})\rvert$                      |
| `netMoment`   | float   | Ferromagnetic order parameter $M_{\text{net}}$                        |
| `circulation` | float   | Vorticity $\Gamma$                                                    |
| `staggered`   | float   | Checkerboard staggered moment $M_{\text{stag}}$                       |

### 5.3 Landscape State Row Schema (`states.jsonl` / `.csv`)

| Field              | Type          | Description                                                                                    |
| :----------------- | :------------ | :--------------------------------------------------------------------------------------------- |
| `geometry`         | string        | Preset or input filename identifier                                                            |
| `N`                | integer       | Magnet count                                                                                   |
| `seed`             | uint32        | PRNG seed                                                                                      |
| `stateId`          | integer       | Energy-ordered catalog ID ($1 \dots \lvert\mathcal{C}\rvert$)                                  |
| `energy`           | float         | Equilibrium potential energy $U(\boldsymbol{\theta}^*)$                                        |
| `lambdaMin`        | float         | Smallest Hessian eigenvalue $\lambda_0$                                                        |
| `omegaMin`         | float         | Signed lowest normal-mode frequency $\omega_0$                                                 |
| `saddle`           | boolean       | `lambdaMin < -1e-7`                                                                            |
| `soft`             | boolean       | `!saddle && lambdaMin < 1e-6`                                                                  |
| `orbit`            | integer       | Symmetry degeneracy $\lvert G \rvert / \lvert\operatorname{Stab}(\boldsymbol{\theta}^*)\rvert$ |
| `hits`             | integer       | Total hits (structured + random)                                                               |
| `randomHits`       | integer       | Hits from uniformly random starts                                                              |
| `randomStarts`     | integer       | Total uniformly random starts $N_{\text{rand}}$                                                |
| `basinShare`       | float \| null | Monte Carlo basin stability $\hat{p} = \text{randomHits}/\text{randomStarts}$                  |
| `basinShareErr`    | float \| null | Binomial standard error $\sqrt{\hat{p}(1-\hat{p})/N_{\text{rand}}}$                            |
| `ballVolFrac`      | float \| null | Star-shaped radial volume fraction $f_{\text{ball}}$                                           |
| `minSingleRadius`  | float \| null | Smallest single-core escape radius (rad)                                                       |
| `minModeRadius`    | float \| null | Smallest normal-mode escape radius (rad)                                                       |
| `meanRandomRadius` | float \| null | Mean escape radius along random unit directions                                                |
| `nonMonotoneRays`  | integer       | Count of rays failing monotonicity spot-checks                                                 |
| `netMoment`        | float         | $M_{\text{net}}$                                                                               |
| `circulation`      | float         | $\Gamma$                                                                                       |
| `staggered`        | float         | $M_{\text{stag}}$                                                                              |

---

## 6. Implementation & Verification Checklist

### Phased Build Steps

1. **Phase A (Core Utilities):** Add `src/math/prng.js`, `src/model/presets.js`, and `src/io/export-graph.js` with unit tests in `test/`.
1. **Phase B (MVP Single-Run CLI):** Implement `tools/cli.mjs` supporting `simulate`, `relax`, and `landscape` with `run-meta.json` and `jsonl`/`csv` writers.
1. **Phase C (Parallel Sweep Runner):** Implement `tools/worker.mjs` and the `sweep` subcommand using `node:worker_threads`.
1. **Phase D (Playwright Harness):** Add read/control methods to `window.__ml`, implement `tools/render-pw.mjs` for `render` and `verify`, and add CI smoke tests.

### Smoke-Test Commands & Expected Assertions

```bash
# 1. Existing unit tests stay green (40/40)
node test/run.js

# 2. Determinism check: identical seed produces byte-identical states.jsonl
node tools/cli.mjs landscape --preset square:3 --starts 50 --basins --seed 42 --out /tmp/ml-a
node tools/cli.mjs landscape --preset square:3 --starts 50 --basins --seed 42 --out /tmp/ml-b
diff -u /tmp/ml-a/states.jsonl /tmp/ml-b/states.jsonl

# 3. Symplectic conservation check: bounded non-secular O(h^2) drift
node tools/cli.mjs simulate --preset rect:2x1 --integrator variational --h 0.01 --steps 20000 --out /tmp/ml-sym
# Assert max(|dE_rel|) < 1e-3 and second-half max <= 2 * first-half max

# 4. Node.js vs. Playwright live-page parity check
node tools/cli.mjs verify --headless true
# Assert exit code 0: E, U, T, and final theta match between Node.js and window.__ml within 1e-12
```
