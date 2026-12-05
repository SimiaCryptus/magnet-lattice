# Magnet Lattice — Educational Exploration

Welcome to the **Magnet Lattice** educational exploration. This series takes you from a simple two-magnet pegboard toy to geometric frustration, symmetry-trapped saddle points, stiffness-vs.-basin inversion, vacancy-induced multistability, and symplectic numerical stability cliffs—all grounded in the real physics engine and interactive web lab.

## Reading & Exploration Path

| Step | Document | What You'll Learn |
| :---: | :--- | :--- |
| **1** | [01-background.md](01-background.md) | Intuition, mental models, visual vocabulary, gentle dipole–dipole & normal-mode math, and a decoded control panel guide. |
| **2** | [02-cli-and-discovery.md](02-cli-and-discovery.md) | Headless CLI (`tools/cli.mjs`) quickstart, flag reference, parameter-space map, and the 7 empirically confirmed recipes. |
| **3** | [03-phenomena-catalog.md](03-phenomena-catalog.md) | Field guide to all 7 confirmed phenomena (`P1`–`P7`) with visual signatures, CLI numbers, and physical explanations. |
| **4** | [04-ui-experiments.md](04-ui-experiments.md) | Six hands-on **Predict → Observe → Explain → Go Further** browser labs plus open-ended sandbox quests. |
| **5** | [05-series-plan.md](05-series-plan.md) | Five-episode narrated video curriculum, technical harness architecture, and beat-by-beat storyboards. |

*(For the formal mathematical specification and research manuscript that this exploration builds upon, see [../algorithm-and-math.md](../algorithm-and-math.md) and [../paper.md](../paper.md).)*

---

## Headless CLI Quickstart

Run from `experiments/magnet-lattice/`:

```bash
# Verify determinism, symplectic energy conservation, and exact 2-magnet modes
node tools/cli.mjs verify

# Run a conservative 2-magnet dimer simulation
node tools/cli.mjs run --preset rect:2x1 --k 1 --I 1 --gamma 0 --h 0.02 --steps 2000 --init random --seed 1

# Map all 4 stable states and transitions of the center-vacated 3x3 lattice
node tools/cli.mjs landscape --preset square:3:vac=4 --starts 250 --basins --random-dirs 12 --seed 101
```

---

## Narrated Video & Walkthrough Series

Open the generated multi-episode hub at [../../demo/series/index.html](../../demo/series/index.html) (serve `experiments/magnet-lattice/` over local HTTP—e.g., `python3 -m http.server 8000`—so WebVTT subtitle tracks load in your browser):

| Episode | Title & Walkthrough Report | Core Phenomena | Linked Lab |
| :---: | :--- | :--- | :---: |
| **1** | [Two Magnets, One Conservation Law](../../demo/series/01-dimer-and-conservation/index.html) | Symplectic conservation (`γ = 0`), non-conserved `L`, and damped settling (`γ = 0.25`) | [Exp 1](04-ui-experiments.md#experiment-1-the-symplectic-dimer-dance) |
| **2** | [Chains, Vortices & the Symmetry-Trapped Saddle](../../demo/series/02-saddle-and-vortex/index.html) | 1D ferromagnetic chain (`rect:4x1`), index-1 saddle (`ω₀ = -1.328`), and 2×2 microvortex modes | [Exp 2](04-ui-experiments.md#experiment-2-chains-vs-loops-and-the-symmetry-trapped-saddle) & [Exp 3](04-ui-experiments.md#experiment-3-normal-modes-and-coupling-lines-on-a-microvortex) |
| **3** | [3×3 Frustration & Stiffness Inversion](../../demo/series/03-frustrated-bistability/index.html) | Bistable `square:3`: ultra-soft ground state (`65–68%`) vs. 4× stiffer vortex (`32–35%`) | [Exp 4](04-ui-experiments.md#experiment-4-3x3-frustration-stiffness-inversion-and-damping) |
| **4** | [Punching a Hole: The Vacancy Landscape](../../demo/series/04-vacancy-landscape/index.html) | Center-vacated `square:3:vac=4` doubles to 4 states; stiffest vortex loses to 5.5× softer `#2` | [Exp 5](04-ui-experiments.md#experiment-5-punching-a-hole-vacancy-induced-multistability) |
| **5** | [Breaking the Integrator: Verlet vs. Variational](../../demo/series/05-symplectic-cliff/index.html) | Crossing Verlet's `h·ω_max < 2` cliff (`k=10, I=0.1, h=0.08`) and Variational Newton rescue | [Exp 6](04-ui-experiments.md#experiment-6-breaking-the-integrator-verlet-vs-variational) |
