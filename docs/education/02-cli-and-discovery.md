# Magnet Lattice: Headless CLI & Empirical Discovery

> **Purpose:** Document the headless CLI (`tools/cli.mjs`), the systematic sweeps and targeted probes we ran across the parameter and geometry space, and the **7 confirmed parameter recipes** verified to be reproducible in both the CLI and the live web UI.

---

## 1. CLI Architecture & Quickstart

### Runtime Strategy: Hybrid (Pure Node.js Engine + Optional Playwright Parity)

Because all physics (`src/model/physics.js`, `integrator.js`, `analysis.js`, `lattice.js`, `presets.js`, `neb.js`) and linear algebra (`src/math/linalg.js`, `prng.js`) are zero-dependency ES6 modules with no DOM or Canvas couplings, **Magnet Lattice** uses a **Hybrid** CLI architecture:

- **Pure Node.js (`tools/cli.mjs`, `tools/runner.mjs`, `tools/worker.mjs`):** Executes deterministic time integration (`run`/`simulate`), equilibrium relaxation & eigen-analysis (`relax`), symmetry-reduced landscape + basin mapping (`landscape`), and parallel multi-worker parameter sweeps (`sweep`) at native V8 speed.
- **Playwright Parity & Rendering (`tools/render-pw.mjs`):** Optionally drives the live `index.html` UI in headless Chromium to cross-check UI-to-CLI numerical parity (`verify --playwright`) or capture canvas snapshots (`render`).
- **Zero UI Regressions:** The web app (`index.html`, `src/main.js`) remains 100% intact. Determinism in CLI mode is achieved by injecting a seeded `mulberry32` PRNG (`src/math/prng.js`) into `MinimaSweep` and `BasinAnalysis`, leaving browser UX unchanged.

### Quickstart Commands

Run from `experiments/magnet-lattice/` (or pass the path from the repo root):

```bash
# 1. Verify determinism, symplectic energy conservation, and exact 2-magnet modes
node tools/cli.mjs verify

# 2. Simulate a 2-magnet dimer for 2,000 steps (default k=1, I=1, gamma=0, h=0.02)
node tools/cli.mjs run --preset rect:2x1 --steps 2000 --init random --seed 1 --out /tmp/ml-dimer --format json

# 3. Relax a 2x2 square from all-zero angles and inspect its normal modes
node tools/cli.mjs relax --preset square:2 --seed 1 --out /tmp/ml-sq2 --format json

# 4. Map all stable states and inter-basin transitions of a center-vacated 3x3 square
node tools/cli.mjs landscape --preset square:3:vac=4 --starts 250 --basins --random-dirs 12 --seed 101 --out /tmp/ml-vac4 --format json

# 5. Run a parallel sweep from a JSON config (e.g., results/agenda/suite1-cfg.json)
node tools/cli.mjs sweep --config results/agenda/suite1-cfg.json --concurrency 4 --out /tmp/ml-sweep
```

### CLI Flag Reference (Mapped to UI Controls)

| CLI Flag | Type & Default | Corresponding UI Control | Notes |
| :--- | :--- | :--- | :--- |
| `--preset <spec>` | string (`square:3`, `rect:4x1`, `ring:5`, `:vac=4`) | **Draw** mode cell placement / **Import** | Generates exact grid or ring arrangements |
| `--input <path>` | JSON file path | **Data (JSON)** → **Import** | Uses the exact same schema (`src/io/serialize.js`) |
| `--k <num>` | float (`1.0`) | **Coupling k** (`0.1`–`10`, step `0.1`) | Dipole–dipole coupling constant |
| `--m <num>` | float (`1.0`) | **⚙ Settings → Dipole strength m** (`≥ 0.01`) | Shared magnetic dipole moment |
| `--I <num>` | float (`1.0`) | **Inertia I** (`0.1`–`10`, step `0.1`) | Moment of inertia per disk |
| `--gamma <num>` | float (`0.0`) | **Damping γ** (`0`–`2`, step `0.01`) | Viscous rotational damping |
| `--h <num>` | float (`0.02`) | **Timestep h** (`0.001`–`0.1`, step `0.001`) | Fixed integration timestep |
| `--integrator <name>` | `verlet` \| `variational` (`verlet`) | **Integrator** dropdown | Störmer–Verlet vs. Variational (Newton) |
| `--steps <int>` | int (`5000`) | **▶ Play** / **Step** | Total fixed-`h` integration steps |
| `--starts <int>` | int (`200`) | **Random starts** + **Sweep** (`1`–`5000`) | Structured seeds + random starts |
| `--basins` | flag (`false`) | **Basins** button | Enables ray bisection & transition graph |
| `--random-dirs <int>` | int (`8`) | **Random directions per state** (`0`–`200`) | Random unit rays per stable state |
| `--seed <int>` | uint32 (`1`) | *(CLI-only; UI uses `Math.random`)* | Guarantees bit-for-bit reproducible runs |

### Determinism Smoke Check

Running `node tools/cli.mjs verify` confirms:

- `[verify] PASS determinism: landscape same-seed byte equality`
- `[verify] PASS symplectic (verlet): bounded non-secular energy drift (maxAbsDE=6.74e-6, newtonFail=0)`
- `[verify] PASS symplectic (variational): bounded non-secular energy drift (maxAbsDE=1.17e-7, newtonFail=0)`
- `[verify] PASS analytic 2-magnet equilibrium & normal modes (U=-2.000000, omega=[1.0000, 1.7321])`

---

## 2. Exploration Design & Observables

To separate trivial behavior from rich, teachable physics, we evaluated six quantitative observables across both the existing five-suite experimental archive (`results/agenda/agenda-data.json`, 12 geometries, 242.9 s wall time) and fresh targeted educational probes:

| Observable | Code Field | What It Detects |
| :--- | :--- | :--- |
| **Max Energy Drift** $\max\lvert\Delta E\rvert$ | `maxAbsDE`, `maxAbsDEFirstHalf` | Distinguishes true symplectic conservation (`maxAbsDE ≈ maxAbsDEFirstHalf ≪ 1`) from numerical blow-up (`maxAbsDE ≫ 10`). |
| **Potential Energy & Stiffness** $U, \lambda_{\min}, \omega_k$ | `energy`, `lambdaMin`, `omega` | Identifies ground states ($U < 0, \lambda_{\min} > 0$), soft collective modes ($\lambda_{\min} \ll 1$), and saddle points ($\lambda_{\min} < 0, \omega_0 < 0$). |
| **Order Parameters** $M_{\text{net}}, \Gamma, M_{\text{stag}}$ | `netMoment`, `circulation`, `staggered` | Classifies physical textures: ferromagnetic chain ($M_{\text{net}} \approx 1$), closed flux-loop vortex ($\lvert\Gamma\rvert \approx 1$), or striped/antiferromagnetic order. |
| **Catalog Size & Basin Entropy** $\lvert\mathcal{C}\rvert, H_{\text{basin}}$ | `catalogSize`, `basinShare` | Separates monostable landscapes ($\hat{p}_{\text{gs}} = 100\%, H = 0$) from genuinely multistable frustrated landscapes ($\lvert\mathcal{C}\rvert \ge 2, H > 0$). |
| **Radial vs. Monte Carlo Bias** $f_{\text{ball}}$ vs. $\hat{p}$ | `ballVolFrac`, `nonMonotoneRays` | Reveals folded, non-star-shaped basins where straight rays exit and re-enter the same basin. |
| **Final Torque & Kinetic Energy** | `finalMaxTorque`, `Tf` | Confirms damped trajectories have actually settled into an equilibrium within interactive viewing time. |

### Probes Executed

1. **Baseline & Conservative Dynamics:** `rect:2x1` at default parameters (`k=1, I=1, gamma=0, h=0.02`, `steps=2000`, `seed=1`) plus the 8-run Suite 1 convergence sweep ($h \in \{0.005, 0.01, 0.02, 0.04\}$).
1. **Symmetry-Trapped Saddle Discovery:** `relax` on `square:2` starting from uniform $\theta_i = 0$ (the exact default angle when a user clicks 4 cells in **Draw** mode).
1. **Topology & Frustration Survey:** `landscape --basins` across `rect:4x1`, `ring:5`, `square:2`, `square:3`, `square:3:vac=4`, and `square:4` (`starts=100..250`, `seed=101`).
1. **Damped Annealing Comparison:** `square:3` from identical random initial state (`seed=7`) at $\gamma = 0.2$ (underdamped) vs. $\gamma = 1.5$ (heavily damped), `steps=2000`, plus Suite 5 ($\gamma \in [0.05, 2.0]$, 160 starts).
1. **Integrator Stability Cliff (UI-Reachable):** `square:2` at stiff UI bounds (`k=10, I=0.1` and `k=10, I=0.2`, `h=0.08`, `gamma=0`, `steps=500`, `seed=7`), comparing `verlet` vs. `variational`.

---

## 3. Parameter Space Map

```text
TOPOLOGY AXIS (at k = 1, I = 1, m = 1)
├── 1D Chain (rect:4x1, N=4)          → Monostable Ferromagnetic Chain (M_net = 1.00, p_gs = 100%)
├── Small Ring / Plaquette            → Monostable Closed Flux-Loop Microvortex (|Γ| = 1.00, p_gs = 100%)
│   (square:2, ring:5, ring:6)          [NB: relaxing uniform θ=0 on square:2 traps on index-1 saddle!]
├── Frustrated 2D Square (square:3)   → Bistable: Soft Striped GS (λ_min=0.022, 65–68%)
│                                       vs. 4× Stiffer Vortex Metastable (λ_min=0.085, 32–35%)
└── Center Vacancy (square:3:vac=4)   → 4-State Rich Landscape (H_basin = 1.20): Stiffest Vortex GS
                                        (λ_min=2.80, 31–32%) LOSES basin share to 5.5× softer #2 (45–49%)

DYNAMICS & INTEGRATOR AXIS (Simulate mode)
├── γ = 0, h ≪ 2/ω_max (e.g. h=0.02) → Perpetual symplectic oscillation; bounded ΔE/E₀ ~ 10⁻⁴
├── γ = 0.2 (underdamped)             → Inertial ringing & ballistic barrier crossing → settles in ~5–10 s
├── γ = 1.5 (heavily damped)          → Smooth overdamped creep straight into nearest valley
└── k=10, I=0.1, h=0.08, γ=0         → Störmer–Verlet EXPLODES (E: 9.4 → 22,548);
                                        Variational (Newton) stays bounded (0 Newton failures)
```

---

## 4. Confirmed Parameter Recipes

Every recipe below was run through `tools/cli.mjs`, verified to stay strictly within the web UI's slider/input ranges, and checked for clear visual payoff within 5–20 seconds.

| Recipe ID | Phenomenon Name | Geometry & Exact Parameters | Reproducible CLI Command | Key Observed Metrics | UI Reachability & Pacing |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | **Symplectic Dimer Dance** | `rect:2x1` ($N=2$), `k=1.0`, `I=1.0`, `γ=0.00`, `h=0.020`, `verlet`, `seed=1` | `node tools/cli.mjs run --preset rect:2x1 --k 1 --I 1 --gamma 0 --h 0.02 --integrator verlet --steps 2000 --init random --seed 1` | `E0=1.3831`, `Ef=1.3830`, `maxAbsDE=4.35e-4` (non-secular) | Default-like 2-magnet layout; immediate perpetual motion (<2 s). |
| **R2** | **Symmetry-Trapped Saddle Point** | `square:2` ($N=4$), uniform $\theta_i=0$, `k=1.0`, `I=1.0` | `node tools/cli.mjs relax --preset square:2 --seed 1` | `U=-2.6174`, `λ0=-1.7630`, `ω0=-1.3278` (index-1 saddle, red bar) | Click 4 cells in $2\times 2$ square → **Analyze** → **Relax** → **Compute modes** (<1 s). |
| **R3** | **Closed Flux-Loop Microvortex** | `square:2` ($N=4$) or `ring:5` ($N=5$), `k=1.0`, `I=1.0` | `node tools/cli.mjs landscape --preset ring:5 --starts 100 --basins --random-dirs 8 --seed 101` | `square:2`: `U=-6.7071`, `λ0=1.0607`, `\|Γ\|=1.00`, `p=100%`; `ring:5`: `U=-5.8876`, `λ0=1.1859`, `p=100%` | Draw $2\times 2$ square or import `ring:5` → **Sweep** (<2 s). |
| **R4** | **Ferromagnetic Chain vs. 2D Frustration** | `rect:4x1` ($N=4$), `k=1.0`, `I=1.0` | `node tools/cli.mjs landscape --preset rect:4x1 --starts 100 --basins --random-dirs 8 --seed 101` | `U=-6.5741`, `λ0=1.7698`, `M_net=1.00`, `p=100%`, `\|C\|=1` | Click 4 cells in a horizontal row → **Sweep** (<2 s). |
| **R5** | **Frustrated Bistability & Stiffness Inversion** | `square:3` ($N=9$), `k=1.0`, `I=1.0`, `starts=250`, `random-dirs=12`, `seed=101` | `node tools/cli.mjs landscape --preset square:3 --starts 250 --basins --random-dirs 12 --seed 101` | `#1`: `U=-16.5086`, `λ0=0.0215`, `p=65.0%` (`67.6%` 3-seed mean); `#2`: `U=-16.3658`, `λ0=0.0851` ($4\times$ stiffer), `p=35.0%` | Draw $3\times 3$ square → **Sweep** (~3 s) → **Basins** (~8 s). |
| **R6** | **Vacancy-Induced 4-State Landscape** | `square:3:vac=4` ($N=8$, hollow $3\times 3$ ring), `k=1.0`, `I=1.0`, `starts=250`, `random-dirs=12`, `seed=101` | `node tools/cli.mjs landscape --preset square:3:vac=4 --starts 250 --basins --random-dirs 12 --seed 101` | 4 stable states, 12 edges; `#1` vortex (`λ0=2.7995`, `p=31.7%`) loses to $5.5\times$ softer `#2` (`λ0=0.5108`, `p=49.4%`) | Delete center magnet of $3\times 3$ → **Sweep** (~3 s) → **Basins** (~10 s). |
| **R7** | **Verlet Blow-Up vs. Variational Rescue** | `square:2` ($N=4$), `k=10.0`, `I=0.1`, `γ=0.00`, `h=0.080`, `seed=7` | `node tools/cli.mjs run --preset square:2 --k 10 --I 0.1 --h 0.08 --integrator verlet --steps 500 --init random --seed 7` (repeat with `--integrator variational`) | Verlet: `E0=9.38 → Ef=22,548` (`maxAbsDE=2598`); Variational: `Ef=21.18` (`maxAbsDE=2.44`, `0` Newton failures) | Set sliders `k=10`, `I=0.1`, `h=0.08` → **Play** with Verlet (explodes in <3 s), **Reset**, switch to **Variational (Newton)** (stable!). |

*(Bonus Dynamics Recipe **R5b** — Underdamped vs. Overdamped Settling: run `square:3` at `k=1, I=1, h=0.02, seed=7` with `γ=0.2` vs. `γ=1.5` for `2000` steps; both settle into the `#2` vortex at `U=-16.365`, with `Tf=2.47e-3` at `γ=0.2` vs. `Tf=1.57e-5` at `γ=1.5`.)*

---

## 5. Rejected Candidates, Numerical Artifacts & Caveats

- **Extreme stiffness (`k = 10, I = 0.1, h = 0.10`) with `Variational (Newton)`:** While `h = 0.08` converges cleanly in $\le 7$ Newton iterations, pushing `h` to `0.10` with large initial kinetic energy can occasionally hit the silent `maxIter = 30` ceiling in `variationalStep()`. Use `h = 0.08` (or `I = 0.2, h = 0.08`, max 5 Newton iterations) for a clean, guaranteed comparison.
- **Large lattices ($N \ge 25$) in browser Basin Analysis:** Because `relax()` and `jacobiEigen()` use dense $\mathcal{O}(N^3)$ operations, running **Basins** on a $5\times 5$ lattice ($N=25$) in the browser takes minutes. Keep interactive UI basin demos to $N \le 16$ (`square:2`, `square:3`, `square:3:vac=4`, `square:4`).
- **Slight variation in browser random hit shares:** Because the web UI calls unseeded `Math.random()` during **Sweep**, `square:3` `#1` basin share will fluctuate around `65%–70%` ($\pm 3\%$ standard error at 200–250 starts) rather than hitting the exact `seed=101` number `65.0%`. This is normal Monte Carlo variance, not a bug.
- **Straight-ray barrier overestimation on `square:3` and `square:4`:** As confirmed in `docs/paper.md` (Suite 4), straight-ray barriers in the UI **Transitions** graph overestimate exact CI-NEB saddle heights by up to $9.8\times$–$11.7\times$ on frustrated 2D lattices because real transitions bend cooperatively around dipole collisions.
