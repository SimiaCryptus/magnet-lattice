# Magnet Lattice

**An interactive 2D physics lab for freely rotating magnetic dipoles pinned on a lattice—bridging continuous dipolar $XY$ rotors and discrete artificial spin ice through symplectic dynamics, normal-mode analysis, and multistable energy-landscape mapping.**

---

## 1. What You're Seeing (Quick Visual Guide)

- **Magnetic disks (Main Canvas):** Each dark circle is a planar dipole pinned to a grid cell. The **red half with arrowhead** marks the North pole ($\theta_i$), and the **blue half** marks the South pole ($\theta_i + \pi$). A light-blue ring marks the magnet under your cursor; **gold rings** highlight the active magnet pair when hovering the **Coupling matrix**.
- **Coupling lines & normal-mode wedges (Analyze mode):** After clicking **Compute modes**, colored lines between disks encode the normalized Hessian coupling $C_{ij}$ (**red** for opposing restoring coupling $H_{ij} > 0$, **blue** for cooperative coupling $H_{ij} < 0$). Colored arc wedges outside each disk show the selected normal-mode eigenvector (**green** for positive twist, **red** for negative twist).
- **Floating HUD & Live Diagnostics:** The top bar switches interaction modes (**Draw**, **Simulate**, **Analyze**), controls playback (**▶ Play**, **⏭ Step**, **↺ Reset**), displays live magnet-count telemetry, and opens **⚙ Settings** (`S` or `,`). Open **⚙ Settings → Simulate → Diagnostics** to track time `t`, total energy `E`, kinetic energy `T`, potential energy `U`, spin angular momentum `L`, and relative energy drift `ΔE/E₀`.
- **Energy-Landscape Charts (`⚙ Settings → Analyze`):** **Stable states** lists symmetry-reduced equilibria sorted from ground state (`#1`) upward; **Eigen-spectrum** plots signed normal-mode frequencies (**green** = stable, **red** = unstable saddle direction); **Transitions & Basins** draws the inter-basin transition graph (nodes positioned vertically by energy, sized by basin share, arrows colored from amber to violet by straight-ray barrier height $\Delta U$).

---

## 2. Try These First (3 Signature Recipes)

| Recipe                                       | Exact UI Steps                                                                                                                                                                                                                                                                                                                                                              | What to Watch For                                                                                                                                                                                                                                                                  |
| :------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Symplectic Dimer & Non-Conserved `L`**  | Place two tilted magnets at `[-1, 0]` and `[1, 0]` in **Draw** mode. Open **⚙ Settings → Simulate → Dynamics Parameters** (`Coupling k = 1.0`, `Inertia I = 1.0`, `Damping γ = 0.00`, `Timestep h = 0.020`, `Störmer–Verlet`) and click HUD **▶ Play** (`Space`). After ~10 s, raise **Damping γ** to `0.25`.                                                               | At `γ = 0`, `T` and `U` trade back and forth while `E` stays bounded (`ΔE/E₀ ~ 10⁻⁴`), yet total spin angular momentum `L` oscillates because fixed pegs push back on the substrate. Raising `γ` drains energy until both magnets lock head-to-tail (`→ →`).                       |
| **2. 3×3 Frustration & Stiffness Inversion** | In **Draw** mode, click **⚙ Settings → Draw → Clear all** and place a $3\times 3$ square (`9` magnets). Open **⚙ Settings → Analyze → Stable states**, set **Random starts** to `250`, and click **Sweep**. Click `#1` and `#2`, run **Compute modes** on each, then run **Transitions & Basins → Basins**.                                                                 | Two competing states emerge: the antiparallel ground state (`#1`, `U ≈ -16.51`, `~65–68%` basin share) has a tiny soft mode (`ω₀ ≈ 0.147`), whereas the metastable vortex (`#2`, `~32–35%`) is **$4\times$ stiffer** (`ω₀ ≈ 0.292`) yet captures half as much configuration space. |
| **3. Symplectic Stability Cliff**            | Draw a $2\times 2$ square with two tilted magnets. Open **⚙ Settings → Simulate → Dynamics Parameters**, set **Coupling k** = `10.0`, **Inertia I** = `0.1`, **Damping γ** = `0.00`, **Timestep h** = `0.080`, and **Integrator** = `Störmer–Verlet`. Click HUD **▶ Play** (~3 s), then **↺ Reset**, switch **Integrator** to `Variational (Newton)`, and press **▶ Play**. | Explicit Störmer–Verlet crosses its linear stability limit ($h\omega_{\max} > 2$) and explodes (`ΔE/E₀` blows up). The implicit-midpoint **Variational (Newton)** integrator runs the exact same stiff setup smoothly with bounded energy.                                         |

---

## 3. How It Works (Intuition & Core Math)

Picture a pegboard where every peg holds a flat magnetic disk free to spin in place ($\theta_i \in S^1$) but unable to translate. Two disks side-by-side prefer opposite orientations ($\uparrow\;\downarrow$), while two disks end-to-end prefer head-to-tail alignment ($\rightarrow\;\rightarrow$, twice as deep). On a 2D lattice, these anisotropic preferences compete—creating [geometric frustration](../../glossary/index.html), closed flux-loop microvortices, and multiple [basins of attraction](../../glossary/index.html) separated by saddle ridges on the $N$-torus $\mathbb{T}^N$.

For each pair $(i, j)$ separated by distance $r_{ij}$ along bond angle $\phi_{ij}$ with coupling $c_{ij} = km^2 / r_{ij}^3$, the pairwise dipole–dipole potential energy (`src/model/physics.js`) is:

$$U_{ij}(\theta_i, \theta_j) = \frac{km^2}{r_{ij}^3}\Big[\cos(\theta_i - \theta_j) - 3\cos(\theta_i - \phi_{ij})\cos(\theta_j - \phi_{ij})\Big].$$

With uniform moment of inertia $I$ and viscous damping $\gamma \ge 0$, each rotor obeys the Lagrange–d'Alembert equation of motion, integrated by second-order [symplectic integrators](../../glossary/index.html) (`verletStep` and implicit-midpoint `variationalStep` in `src/model/integrator.js`):

$$I\ddot{\theta}_i = -\frac{\partial U}{\partial \theta_i} - \gamma\dot{\theta}_i.$$

Near any equilibrium $\boldsymbol{\theta}^*$, the eigenvalues $\lambda_k$ of the analytic [Hessian matrix](../../glossary/index.html) $H_{ab} = \partial^2 U / \partial\theta_a\partial\theta_b$ give the [normal-mode](../../glossary/index.html) frequencies $\omega_k = \sqrt{\lambda_k / I}$. Every planar dipole lattice obeys an exact trace identity proving that no linearly stable local minimum ($H \succ 0$) can exist with $U \ge 0$:

$$\operatorname{Tr}(H(\boldsymbol{\theta})) = \sum_{i=0}^{N-1} H_{ii}(\boldsymbol{\theta}) = -2\,U(\boldsymbol{\theta}).$$

For gentle intuition, visual decoders, and a full control guide, read [docs/education/01-background.md](docs/education/01-background.md). For complete derivations, code-to-theory mappings, and numerical complexity analysis, see [docs/algorithm-and-math.md](docs/algorithm-and-math.md).

---

## 4. Working Results & Key Findings

Five automated headless experimental suites (`node tools/run-agenda.mjs`, 242.9 s total wall time, `results/agenda/report.html` + `results/agenda/agenda-data.json`) tested four pre-registered hypotheses across 12 lattice geometries ($N = 2$ to $16$), validating bounded symplectic conservation (`0` Newton failures) and revealing how local stiffness and 1D ray probes diverge from global landscape topology:

- **H1 — Linear Stiffness vs. Global Basin Share (Mixed):** Across all 12 geometries (59 catalogued states), Spearman $\rho(\lambda_{\min}, \hat{p}) = 0.471$ (95% CI `[0.24, 0.65]`), inflated by stiff monostable chains/rings at $\hat{p} = 100\%$. _Within_ frustrated multistable clusters, local stiffness fails to rank global stability: on `square:3`, the $4\times$ softer ground state ($\lambda_{\min} = 0.0215$) captures `67.6%` of configuration space; on center-vacated `square:3:vac=4`, the stiffest ground state in the study ($\lambda_{\min} = 2.7995$) captures only `30.9%`, losing to a $5.5\times$ softer metastable state (`44.7%`).
- **H2 — Star-Shaped Basin-Volume Bias (Confirmed):** Discrepancy $|\log_{10}(f_{\text{ball}} / \hat{p})|$ between the radial `ballVolumeFraction` estimator and unbiased Monte Carlo basin share jumps from `0.00` dex at $N = 4, 6$ to `0.49` dex (`3.12×`) at $N = 9$, `0.38` dex at $N = 12$, and `0.34` dex at $N = 16$, with `11.0%–19.0%` non-monotone (re-entrant) rays across all cluster sizes.
- **H3 — Straight-Ray Bounds vs. Exact CI-NEB Saddle Barriers (Confirmed):** Across 14 inter-basin transition edges, **14/14** climbing-image nudged elastic band (`src/model/neb.js`) paths converge to exact Morse index-1 saddles. Cooperative curved pathways undercut straight-ray maxima by a median factor of **`3.58×`** (Wilcoxon $p = 1.47 \times 10^{-3}$), reaching `7.92×` median on `square:3` and `5.61×` median (up to `9.77×`) on `square:4`.
- **H4 — Inertial vs. Overdamped Basin Reshaping (Refuted):** On `square:3` ($160$ matched starts), lightly damped Verlet ($\gamma = 0.05$, $\hat{p}_{\text{gs}} = 64.4\%$) is statistically indistinguishable from pure gradient flow `relax()` (`66.3%`, $p = 0.725$). Both integrators match identically for $\gamma \ge 0.1$ (peaking modestly at $\gamma = 0.2$ with `74.4%`) and diverge only in chaotic transients at $\gamma = 0.05$.

![Five canonical discovered ground states across square, ring, and vacancy geometries with energy, stiffness, basin share, and circulation annotations](results/agenda/figures/fig2-ground-states.svg)

_Discovered ground states across five topologies: closed microvortices on `square:2`, `ring:5`, and center-vacated `square:3:vac=4`, antiparallel columns on `square:3`, and a four-plaquette vortex texture on `square:4`._

![Scatter plot comparing straight-ray barrier upper bounds against exact 15-image CI-NEB index-1 saddle barriers across 14 transition edges, showing cooperative multi-rotor pathways undercutting straight rays by a median factor of 3.58x](results/agenda/figures/fig5-suite4-h3-barriers.svg)

_Straight-ray barrier upper bounds $\Delta U_{\text{ray}}$ versus exact CI-NEB index-1 saddle barriers $\Delta U_{\text{NEB}}$ across 14 transition-graph edges (median ratio $3.58\times$, Wilcoxon $p = 1.47 \times 10^{-3}$)._

Read the complete manuscript in [docs/paper.md](docs/paper.md) or browse the self-contained automated report in [results/agenda/report.html](results/agenda/report.html).

---

## 5. Documentation & Exploration Map

|     Depth     | Document / Resource                                                              | What You'll Find                                                                                       |
| :-----------: | :------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
|   **Learn**   | [docs/education/README.md](docs/education/README.md)                             | Educational hub linking all 5 learning guides, CLI quickstart, and narrated episodes.                  |
|   **Learn**   | [docs/education/01-background.md](docs/education/01-background.md)               | Mental models, visual vocabulary, gentle math, and a complete control-panel decoder.                   |
|   **Learn**   | [docs/education/02-cli-and-discovery.md](docs/education/02-cli-and-discovery.md) | Headless CLI (`tools/cli.mjs`) guide, parameter map, and 7 confirmed recipes.                          |
|   **Learn**   | [docs/education/03-phenomena-catalog.md](docs/education/03-phenomena-catalog.md) | Field guide to 7 confirmed phenomena (`P1`–`P7`) with quantitative signatures.                         |
|   **Learn**   | [docs/education/04-ui-experiments.md](docs/education/04-ui-experiments.md)       | Six hands-on **Predict → Observe → Explain** browser labs and sandbox quests.                          |
|   **Learn**   | [docs/education/05-series-plan.md](docs/education/05-series-plan.md)             | Five-episode narrated video curriculum and beat-by-beat storyboards.                                   |
|   **Watch**   | [demo/series/index.html](demo/series/index.html)                                 | Interactive 5-episode narrated Playwright video & screenshot walkthrough series.                       |
|   **Spec**    | [docs/algorithm-and-math.md](docs/algorithm-and-math.md)                         | Exact equations, symbol table, code-to-theory mapping, and discrepancy audit.                          |
|   **Spec**    | [docs/prior-work.md](docs/prior-work.md)                                         | Verified literature review, comparative matrix, and novelty positioning.                               |
|   **Spec**    | [docs/cli-plan.md](docs/cli-plan.md)                                             | Headless CLI architecture, seeded determinism design, and output schemas.                              |
|   **Spec**    | [docs/research-agenda.md](docs/research-agenda.md)                               | Pre-registered hypotheses (`H1`–`H4`), suite designs, and statistical protocols.                       |
|  **Results**  | [docs/paper.md](docs/paper.md)                                                   | Full research manuscript synthesizing Suites 1–5 with all 6 vector figures.                            |
|  **Results**  | [results/agenda/report.html](results/agenda/report.html)                         | Self-contained HTML experimental report backed by [agenda-data.json](results/agenda/agenda-data.json). |
| **Reference** | [Math Glossary](../../glossary/index.html)                                       | Site-wide mathematical terminology dictionary across 15 domains.                                       |

> **Historical Author Notes:** Early design scratchpads are preserved for provenance in [idea.md](idea.md) and [notes.md](notes.md). They are not user-facing specifications—where the live engine diverged (for example, symplectic $\mathcal{O}(h^2)$ shadow-Hamiltonian bounds rather than machine-exact energy conservation, and exact CI-NEB saddle refinement implemented in `src/model/neb.js`), the authoritative record is [docs/algorithm-and-math.md](docs/algorithm-and-math.md).

---

## 6. Running Locally & Headless CLI

From `Math/experiments/magnet-lattice/`:

```bash
# Serve the interactive browser lab locally (open http://localhost:8000)
python3 -m http.server 8000

# Run the unit test suite (physics derivatives, symplectic conservation, analysis, CLI)
npm test

# Verify deterministic headless CLI, energy bounds, and exact 2-magnet modes
node tools/cli.mjs verify

# Map all 4 stable states and basin transitions of the center-vacated 3x3 lattice
node tools/cli.mjs landscape --preset square:3:vac=4 --starts 250 --basins --random-dirs 12 --seed 101

# Re-run the full 5-suite empirical research agenda (regenerates results/agenda/)
node tools/run-agenda.mjs
```
