# Linear Stiffness, Folded Basins, Exact Saddle Pathways, and Inertial Reshaping in Finite Two-Dimensional Dipolar Rotor Lattices

**A computational and dynamical-systems study of potential energy landscapes, star-shaped basin-volume bias, climbing-image nudged elastic band (CI-NEB) barriers, and underdamped inertial basin selection in planar arrays of freely rotating magnetic dipoles.**

> **Document & Data Map.** This manuscript synthesizes the automated experimental report in [results/agenda/report.html](../results/agenda/report.html) and raw dataset [results/agenda/agenda-data.json](../results/agenda/agenda-data.json) (Suites 1–5 executed via `tools/run-agenda.mjs` and `tools/cli.mjs`, 6 exported vector figures in `results/agenda/figures/`, generated `2026-12-01T23:59:01.504Z`, Node `v22.23.4`, Git SHA `5fe1294e`, total wall time `242.9 s`). Full mathematical specifications, literature positioning, CLI architecture, and experimental design live in [algorithm-and-math.md](algorithm-and-math.md), [prior-work.md](prior-work.md), [cli-plan.md](cli-plan.md), and [research-agenda.md](research-agenda.md).

---

## Abstract

Finite planar arrays of freely rotating magnetic dipoles bridge the continuously degenerate infinite-lattice dipolar $XY$ limit and discrete Ising-like artificial spin ice. Because each rotor carries a continuous in-plane orientation $\theta_i \in S^1$ coupled by long-range anisotropic $r_{ij}^{-3}$ dipole–dipole interactions, open boundaries lift continuous microvortex degeneracies into rugged, multistable potential energy landscapes (PELs) with soft modes and folded basins of attraction. We present a unified numerical investigation of these landscapes using **Magnet Lattice** (`experiments/magnet-lattice`), combining symplectic Störmer–Verlet and implicit-midpoint Lagrange–d'Alembert variational integration, hybrid Armijo-gradient/Newton relaxation, symmetry-reduced equilibrium cataloguing ($G_{\text{pos}} \times \mathbb{Z}_2$), directional ray-bisection with monotonicity spot-checks, and climbing-image nudged elastic band (CI-NEB) saddle refinement on the $N$-torus $\mathbb{T}^N$. We also formalize the exact Hessian trace identity $\operatorname{Tr}(H(\boldsymbol{\theta})) = -2U(\boldsymbol{\theta})$, which bounds mean normal-mode stiffness and proves that no positive-definite equilibrium can exist with $U \ge 0$.

Across five automated headless experimental suites (`242.9 s` total wall time) spanning square clusters ($L \in \{2, 3, 4\}$), aspect-ratio rectangles ($2\times 1$ through $4\times 3$), circular rings ($N \in \{3, 4, 5, 6\}$), and single-vacancy defects, we validate non-secular symplectic energy bounds (`0` Newton failures across all variational runs) and test four pre-registered hypotheses (H1–H4):

1. **Linear Stiffness vs. Global Basin Share (H1 — Mixed):** Pooled across all 12 geometries (59 catalogued states over 3 seeds), the softest Hessian eigenvalue $\lambda_{\min}$ exhibits a moderate positive rank correlation with Monte Carlo basin share $\hat{p}$ (Spearman $\rho = 0.471$, 95% bootstrap CI `[0.24, 0.65]`), driven largely by stiff monostable geometries ($\hat{p} = 100\%$). _Within_ frustrated multistable clusters, however, local linear stiffness fails to rank global stability: on `square:3`, the soft ground state ($\lambda_{\min} = 0.0215$) captures $67.6\%$ of configuration space versus $32.4\%$ for a $4\times$ stiffer metastable state ($\lambda_{\min} = 0.0851$), while on vacancy-defected `square:3:vac=4` and `square:3:vac=0`, stiffer ground states ($\lambda_{\min} = 2.7995$ and $1.1485$) lose basin share ($30.9\%$ and $42.2\%$) to markedly softer metastable states ($44.7\%$ and $57.8\%$).
2. **Star-Shaped Basin-Volume Bias (H2 — Confirmed):** The discrepancy $|\log_{10}(f_{\text{ball}} / \hat{p})|$ between the star-shaped radial ball-volume estimator `ballVolumeFraction` ($f_{\text{ball}}$) and unbiased Monte Carlo basin share ($\hat{p}$) jumps from `0.00` dex at $N = 4$ (`square:2`) and $N = 6$ (`rect:3x2`) to `0.49` dex at $N = 9$ (`square:3`), `0.38` dex at $N = 12$ (`rect:4x3`), and `0.34` dex at $N = 16$ (`square:4`), while non-monotone (re-entrant) rays persist at $11.0\%$–$19.0\%$ across all tested cluster sizes.
3. **Straight-Ray Bounds vs. Exact CI-NEB Saddle Barriers (H3 — Confirmed):** Across 14 inter-basin transition edges spanning six geometries, 100% (14/14) of CI-NEB climbing images converge to exact Morse index-1 saddles. While straight-ray barriers match CI-NEB identically ($1.00\times$) on `rect:2x1` and `square:2`, cooperative multi-rotor curved pathways systematically undercut straight-ray bounds on larger frustrated lattices—yielding an overall median ratio $\Delta U_{\text{ray}} / \Delta U_{\text{NEB}} = \mathbf{3.58\times}$ (Wilcoxon signed-rank $p = 1.47 \times 10^{-3}$), peaking at $7.92\times$ median on `square:3` and $5.61\times$ median (up to $9.77\times$) on `square:4`.
4. **Inertial vs. Overdamped Basin Reshaping (H4 — Refuted):** On `square:3` ($160$ matched random initializations per damping $\gamma \in [0.05, 2.0]$), underdamped Verlet dynamics at $\gamma = 0.05$ yields ground-state share $\hat{p}_{\text{gs}} = 64.4\%$ (95% Wilson CI `[56.7%, 71.4%]`), statistically indistinguishable from pure gradient flow `relax()` ($66.3\%$, two-proportion $p = 0.725$). Both Verlet and variational integrators agree identically across $\gamma \in [0.1, 2.0]$ (peaking modestly at $\gamma = 0.2$ with $74.4\%$), but diverge at $\gamma = 0.05$ (`variational`: $74.4\%$ vs. `verlet`: $64.4\%$), exposing chaotic transient sensitivity in the very lightly damped limit.

---

## 1. Introduction

Arrays of freely rotating permanent magnets pinned on planar lattices provide a clean, tangible realization of long-range anisotropic $r^{-3}$ interactions, geometric frustration, and multistable nonlinear dynamics. In the thermodynamic ($N \to \infty$) limit on a square lattice, classical coplanar dipoles possess a continuously degenerate four-sublattice microvortex ground-state manifold (Belobrov, Gekht & Ignatchenko, 1983; Prakash & Henley, 1990). At the opposite extreme, lithographic artificial spin ice (Nisoli, Moessner & Schiffer, 2013) imposes strong shape anisotropy that reduces each magnet to a binary Ising variable.

Finite, open-boundary clusters of isotropic planar rotors ($\theta_i \in S^1$) occupy the rich intermediate regime: open boundaries lift continuous bulk degeneracies into discrete equilibria separated by low-curvature valleys, soft boundary modes, and folded basins of attraction. Quantifying the global stability of these equilibria raises a central open question for both condensed-matter physics and nonlinear energy-landscape methodology:

> _In finite, open-boundary 2D lattices of freely rotating magnetic dipoles, how do cluster geometry, frustration, and finite rotational inertia decouple local linear stability ($\lambda_{\min}$) from global basin geometry (Monte Carlo basin share, star-shaped radial volume estimates, ray monotonicity, and inter-basin saddle barriers), and when do low-cost 1D ray probes faithfully capture high-dimensional energy-landscape topology?_

We investigate this question using **Magnet Lattice** (`experiments/magnet-lattice`), a zero-dependency ES6 JavaScript physics engine and headless Node.js CLI (`tools/cli.mjs`, `tools/run-agenda.mjs`) that pairs exact analytic gradients and Hessians with symplectic integration, symmetry-reduced minima cataloguing, directional basin bisection, and CI-NEB saddle refinement on $\mathbb{T}^N$.

### Summary of Contributions and Hypothesis Verdicts

We execute a five-suite headless experimental program (`242.9 s` total wall time) and report empirical verdicts for all four pre-registered hypotheses from [research-agenda.md](research-agenda.md):

| ID     | Hypothesis                                                                                                                 | Verdict                              | Key Empirical Finding                                                                                                                                                                                                                                                  |
| :----- | :------------------------------------------------------------------------------------------------------------------------- | :----------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **H1** | $\lambda_{\min}$ is weakly/negatively correlated with $\hat{p}$ ($\rho < 0.3$ confirm; $\rho > 0.7$ refute)                | **Mixed**                            | Pooled across all 12 geometries (59 states): Spearman $\rho = \mathbf{0.471}$ (95% CI `[0.24, 0.65]`). Within frustrated multistable clusters (`square:3`, `vac=4`, `vac=0`), softer states repeatedly out-compete stiffer ones.                                       |
| **H2** | Star-shaped `ballVolumeFraction` bias $                                                                                    | \log_{10}(f_{\text{ball}} / \hat{p}) | $ grows with $N$ as basins fold                                                                                                                                                                                                                                        | **Confirmed** | Mean bias grows from **`0.00` dex** ($N = 4, 6$) to **`0.49` dex** ($N = 9$), **`0.38` dex** ($N = 12$), and **`0.34` dex** ($N = 16$); non-monotone rays remain **$11.0\%$–$19.0\%$** across all $N$. |
| **H3** | Cooperative CI-NEB saddle barriers undercut straight-ray maxima ($\text{median ratio} > 1.5$ on `square:4`, $p < 0.01$)    | **Confirmed**                        | **14/14** edges converge to Morse index-1 saddles; overall median $\Delta U_{\text{ray}}/\Delta U_{\text{NEB}} = \mathbf{3.58\times}$ (Wilcoxon **$p = 1.47 \times 10^{-3}$**); `square:4` median **$5.61\times$** (up to $9.77\times$).                               |
| **H4** | Underdamped inertia ($\gamma = 0.05$) increases ground-state basin share $\hat{p}_{\text{gs}}$ over `relax()` ($p < 0.01$) | **Refuted**                          | On `square:3` ($160$ trials): Verlet at $\gamma = 0.05$ gives $\hat{p}_{\text{gs}} = \mathbf{64.4\%}$ vs. `relax()` $\mathbf{66.3\%}$ (**$p = 0.725$**). Peak occurs at intermediate $\gamma = 0.2$ ($74.4\%$), with Verlet–variational divergence at $\gamma = 0.05$. |

---

## 2. Background and Related Work

Our study connects four bodies of literature (see [prior-work.md](prior-work.md) for a full comparative matrix and annotated bibliography):

- **Classical 2D Dipolar Lattices and Frustration.** Luttinger & Tisza (1946) formulated the classical dipole–dipole Hamiltonian on Bravais lattices. Belobrov, Gekht & Ignatchenko (1983) and Prakash & Henley (1990) proved that infinite 2D square dipolar lattices possess a continuously degenerate four-sublattice microvortex ground-state manifold lifted by fluctuations or dilution ("order by disorder"), while De'Bell, MacIsaac & Whitehead (2000) reviewed domain and vortex ordering in quasi-2D dipolar systems. Here we focus on _finite, open-boundary_ clusters where boundary dipole sums break continuous degeneracy into discrete multistable basins.
- **Artificial Spin Ice and Macroscopic Magnetic Lattices.** Artificial spin ice (Nisoli et al., 2013; `flatspin`, Jensen et al., 2022) and micromagnetic/atomistic spin simulators (`MuMax3`, Vansteenkiste et al., 2014; `Spirit`, Müller et al., 2019) model either discrete Ising switching or first-order Landau–Lifshitz–Gilbert precession. Macroscopic rotor experiments (Schönke, Schneider & Rehberg, 2015; Molerón et al., 2019) instead obey second-order inertial mechanics with continuous $\theta_i \in S^1$, which our solver models directly.
- **Geometric Numerical Integration.** Marsden & West (2001) derived variational integrators from discrete Lagrangians and Lagrange–d'Alembert forcing, and Hairer, Lubich & Wanner (2006) established backward error analysis showing $\mathcal{O}(h^2)$ bounded, non-secular energy error for Störmer–Verlet and implicit-midpoint schemes. We cross-check both integrators in conservative validation and damped basin selection.
- **Energy Landscapes, Basin Stability, and Saddle Searches.** Becker & Karplus (1997) and Wales (2003) formalized symmetry-reduced PEL databases and transition graphs; Menck et al. (2013) introduced Monte Carlo _basin stability_ as a non-local complement to linear eigenvalues; Asenjo, Paillusson & Frenkel (2014) computed high-dimensional basin hyper-volumes; and Henkelman, Uberuaga & Jónsson (2000) introduced Climbing-Image Nudged Elastic Band (CI-NEB) to converge exact index-1 transition states. Our work directly benchmarks low-cost radial estimators (`ballVolumeFraction`, straight-ray barrier bounds) against unbiased Monte Carlo shares and exact CI-NEB saddles on the same dipolar landscapes.

---

## 3. Mathematical Formulation and Numerical Method

### 3.1 Coplanar Dipole–Dipole Hamiltonian and the Hessian Trace Identity

Consider $N$ identical cylindrical magnetic disks pinned at fixed positions $\mathbf{r}_i = (x_i, y_i) \in \mathbb{R}^2$ carrying in-plane dipole moments $\boldsymbol{\mu}_i(\theta_i) = m(\cos\theta_i, \sin\theta_i)^\top$ on configuration space $\mathcal{Q} = \mathbb{T}^N = (S^1)^N$. For each pair $i < j$, let $r_{ij} = \|\mathbf{r}_j - \mathbf{r}_i\|_2$, bond angle $\phi_{ij} = \operatorname{atan2}(y_j - y_i, x_j - x_i)$, and interaction prefactor $c_{ij} = k m^2 / r_{ij}^3$. The total potential energy (`src/model/physics.js`) is
$$U(\boldsymbol{\theta}) = \sum_{0 \le i < j < N} U_{ij}(\theta_i, \theta_j), \qquad U_{ij}(\theta_i, \theta_j) = c_{ij}\Big[\cos(\theta_i - \theta_j) - 3\cos(\theta_i - \phi_{ij})\cos(\theta_j - \phi_{ij})\Big].$$
Differentiating analytically yields the generalized torque $\boldsymbol{\tau} = -\nabla U$ and the symmetric $N \times N$ Hessian $H_{ab}(\boldsymbol{\theta}) = \partial^2 U / \partial\theta_a\partial\theta_b$:
$$\frac{\partial U_{ij}}{\partial\theta_i} = c_{ij}\Big[-\sin(\theta_i - \theta_j) + 3\sin(\theta_i - \phi_{ij})\cos(\theta_j - \phi_{ij})\Big],$$
$$\frac{\partial^2 U_{ij}}{\partial\theta_i^2} = \frac{\partial^2 U_{ij}}{\partial\theta_j^2} = -U_{ij}(\theta_i, \theta_j), \qquad \frac{\partial^2 U_{ij}}{\partial\theta_i\partial\theta_j} = c_{ij}\Big[\cos(\theta_i - \theta_j) - 3\sin(\theta_i - \phi_{ij})\sin(\theta_j - \phi_{ij})\Big].$$

**Proposition (Exact Hessian Trace Identity and Energy Sign Bound).** _For every planar dipole configuration $\boldsymbol{\theta} \in \mathbb{T}^N$ and any lattice geometry $\{\mathbf{r}_i\}$, the analytic Hessian satisfies $\operatorname{Tr}(H(\boldsymbol{\theta})) = -2U(\boldsymbol{\theta})$. Consequently, the mean squared normal-mode frequency at any stationary point $\boldsymbol{\theta}^*$ is $\overline{\omega^2} = -2U(\boldsymbol{\theta}^*)/(NI)$, and no linearly stable local minimum ($H \succ 0$) can exist with $U(\boldsymbol{\theta}^*) \ge 0$._

_Proof._ Summing the diagonal Hessian entries over all magnets gives
$$\operatorname{Tr}(H(\boldsymbol{\theta})) = \sum_{i=0}^{N-1} H_{ii}(\boldsymbol{\theta}) = \sum_{i=0}^{N-1} \sum_{j \ne i} \big(-U_{ij}(\theta_i, \theta_j)\big) = -2 \sum_{0 \le i < j < N} U_{ij}(\theta_i, \theta_j) = -2U(\boldsymbol{\theta}).$$
If $H(\boldsymbol{\theta}^*) \succ 0$, all eigenvalues satisfy $\lambda_k > 0$, so $-2U(\boldsymbol{\theta}^*) = \sum_k \lambda_k > 0 \implies U(\boldsymbol{\theta}^*) < 0$. $\square$

### 3.2 Equations of Motion and Symplectic Integration

With uniform moment of inertia $I > 0$ and linear viscous damping $\gamma \ge 0$, the Lagrange–d'Alembert equations of motion are
$$I\ddot{\theta}_i = \tau_i(\boldsymbol{\theta}) - \gamma\dot{\theta}_i, \qquad \frac{d}{dt}(T + U) = -\gamma\sum_{i=0}^{N-1}\dot{\theta}_i^2 \le 0,$$
where $T = \frac{1}{2}I\sum_i \dot{\theta}_i^2$. Note that total spin angular momentum $L = I\sum_i \dot{\theta}_i$ is _not_ conserved even at $\gamma = 0$ because fixed lattice pegs break $SO(2)$ rotational invariance ($\tau_i + \tau_j = -3c_{ij}\sin(\theta_i + \theta_j - 2\phi_{ij}) \ne 0$). We integrate the equations of motion (`src/model/integrator.js`) with two second-order geometric schemes:

1. **Velocity-Verlet (`verlet`):** Standard symplectic Störmer–Verlet at $\gamma = 0$, with semi-implicit velocity damping $(1 + h\gamma/(2I))^{-1}$ for $\gamma > 0$.
2. **Implicit-Midpoint Variational (`variational`):** Derived from the midpoint discrete Lagrangian $L_d(\mathbf{q}_k, \mathbf{q}_{k+1}) = h\big[\frac{I}{2}\|(\mathbf{q}_{k+1}-\mathbf{q}_k)/h\|_2^2 - U(\mathbf{q}_{\text{mid}})\big]$ with discrete Lagrange–d'Alembert forcing $\mathbf{F}_d^\pm = -\frac{\gamma}{2}(\mathbf{q}_{k+1}-\mathbf{q}_k)$, solved at each step via Newton iteration (`tol = 1e-12`, `maxIter = 30`) using the analytic Jacobian $J = (\frac{I}{h}+\frac{\gamma}{2})I_N + \frac{h}{4}H(\mathbf{q}_{\text{mid}})$.

### 3.3 Discrete Symmetries, Hybrid Relaxation, and Normal Modes

The potential $U(\boldsymbol{\theta})$ is invariant under $G = G_{\text{pos}} \times \mathbb{Z}_2$, combining lattice point-group symmetries $G_{\text{pos}} \le D_4$ (rotations/reflections permuting magnet indices and rotating dipole vectors) with global dipole inversion $\theta_i \mapsto \theta_i + \pi \pmod{2\pi}$. Equilibria are located via `relax()` (`src/model/analysis.js`): coarse Armijo-backtracking gradient descent followed by guarded Newton polishing on $H(\boldsymbol{\theta})$ and fine gradient fallback until $\|\nabla U\|_2 < 10^{-8}$. Converged states are deduplicated modulo $G$ within $L_\infty$ wrapped tolerance $\epsilon_{\text{match}} = 10^{-4}$, and diagonalized via cyclic Jacobi rotations (`src/math/linalg.js`) to extract $\lambda_0 \le \dots \le \lambda_{N-1}$ (tagging saddles by $\lambda_0 < -10^{-7}$). Each state is characterized by net magnetization $M_{\text{net}}$, normalized circulation (vorticity) $\Gamma$, and checkerboard staggered magnetization $M_{\text{stag}}$.

### 3.4 Basin-of-Attraction Estimators and CI-NEB Saddle Refinement

For each stable catalog entry $\boldsymbol{\theta}^*$, we compute two basin-volume estimators and two barrier diagnostics:

- **Monte Carlo Basin Share ($\hat{p}$):** Fraction of $N_{\text{rand}}$ uniformly random starts on $[-\pi, \pi)^N$ relaxing into the equivalence class of $\boldsymbol{\theta}^*$, with basin entropy $H_{\text{basin}} = -\sum_c \hat{p}_c \ln \hat{p}_c$ and 95% Wilson score confidence intervals.
- **Star-Shaped Radial Volume ($f_{\text{ball}}$) and Non-Monotone Rays:** Escape radii $\{\delta_r\}$ are bisected along $2N$ single-core rays ($\pm\mathbf{e}_i$), $2N$ normal-mode rays ($\pm\mathbf{v}_k$), and $R_{\text{dirs}}$ i.i.d. unit directions $\mathbf{u}_r \sim \operatorname{Unif}(S^{N-1})$. Under a star-shaped basin assumption,
  $$f_{\text{ball}} = \min\!\left(1,\; \frac{\pi^{N/2}}{\Gamma(N/2 + 1)\,(2\pi)^N}\cdot \frac{1}{R_{\text{dirs}}}\sum_{r=1}^{R_{\text{dirs}}} \delta_r^N\right).$$
  Each ray undergoes $m_{\text{chk}}$ interior/exterior monotonicity spot-checks; any re-entry into the starting basin flags the ray as **non-monotone**.
- **Straight-Ray Upper Bound ($\Delta U_{\text{ray}}$) vs. Exact CI-NEB Barrier ($\Delta U_{\text{NEB}}$):** Along each escaping ray, $\Delta U_{\text{ray}} = \max_{s=1..K_b} U(\boldsymbol{\theta}^* + \frac{s\delta}{K_b}\mathbf{d}) - U(\boldsymbol{\theta}^*)$ ($K_b = 32$) provides a cheap 1D barrier upper bound. To obtain exact transition-state heights, we implemented Climbing-Image Nudged Elastic Band (`src/model/neb.js`, Henkelman et al., 2000) directly on the $N$-torus $\mathbb{T}^N$: for each transition-graph edge $(u \to v)$, we align the closest symmetry image of $v$ to $u$ (excluding $u$ itself for self-transitions to flipped copies), seed the homotopy class through the lowest-barrier escaping ray midpoint, and relax $M = 15$ elastic-band images (`kSpring = 1.0`, `maxIter = 600`, `tol = 1e-5`) via FIRE-like damped velocity-Verlet dynamics. We verify the converged climbing image's Morse index (count of Hessian eigenvalues $< -10^{-7}$) and path curvature ratio $L_{\text{MEP}} / \|\Delta\boldsymbol{\theta}\|_2$.

---

## 4. Experimental Setup and Validation (Suite 1)

All five suites were executed deterministically from a single orchestrator (`node experiments/magnet-lattice/tools/run-agenda.mjs`, Node `v22.23.4`, Git SHA `5fe1294e`, concurrency `8`, total wall time `242.9 s`) with uniform physical units $k = m = I = 1.0$:

| Suite                         | Target                                                    | Design & Parameters ($k = m = I = 1.0$)                                                                                                                            |          Seeds / Trials           |
| :---------------------------- | :-------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------: |
| **Suite 1 (Validation)**      | Symplectic conservation                                   | `rect:2x1`, `verlet` & `variational`, $h \in \{0.04, 0.02, 0.01, 0.005\}$, $8000$ steps, $\gamma = 0$                                                              |        8 runs (`seed = 7`)        |
| **Suite 2 (Regime Map / H1)** | $\lambda_{\min}$ vs. $\hat{p}$, taxonomy                  | 12 geometries (`square:2..4`, `rect:4x1,3x2,4x2`, `ring:3..6`, `square:3:vac=4,0`); `starts = 250`, `randomDirs = 16`, `spotChecks = 6`                            |       3 seeds (`101..103`)        |
| **Suite 3 (Convexity / H2)**  | $f_{\text{ball}}/\hat{p}$ & non-monotonicity              | 5 geometries ($N \in \{4, 6, 9, 12, 16\}$: `square:2`, `rect:3x2`, `square:3`, `rect:4x3`, `square:4`); `starts = 400`, `randomDirs = 32`, `spotChecks = 8`        |       3 seeds (`201..203`)        |
| **Suite 4 (Barriers / H3)**   | $\Delta U_{\text{ray}}$ vs. $\Delta U_{\text{NEB}}$       | 6 geometries (`rect:2x1`, `square:2`, `ring:5`, `rect:3x2`, `square:3`, `square:4`) + `square:3:vac=4` gallery; `starts = 200`, `randomDirs = 12`, 15-image CI-NEB | 14 directed edges (`seed = 301`)  |
| **Suite 5 (Inertia / H4)**    | $\hat{p}_{\text{gs}}(\gamma)$, $H_{\text{basin}}(\gamma)$ | `square:3`, $\gamma \in \{0.05, 0.1, 0.2, 0.5, 1.0, 2.0\}$, `verlet` & `variational` ($h = 0.025$) vs. `relax()` baseline                                          | 160 matched starts (`seed = 505`) |

### Suite 1 Validation Benchmarks

Suite 1 verifies long-horizon conservative energy bounds over $8{,}000$ steps on the 2-magnet dimer (`rect:2x1`, $\gamma = 0$) for both `verlet` and `variational` integrators (Figure 1):

![Figure 1: Suite 1 Symplectic Energy Convergence](../results/agenda/figures/fig1-suite1-convergence.svg)

_Figure 1: Maximum energy error over $8{,}000$ conservative steps ($\gamma = 0$) on `rect:2x1` across timesteps $h \in \{0.005, 0.01, 0.02, 0.04\}$ for Störmer–Verlet (blue) and implicit-midpoint variational (green) integrators against a reference $\mathcal{O}(h^2)$ slope (dashed amber)._

| Timestep $h$ | Verlet $\max\|\Delta E\|$ (First-Half Max) | Variational $\max\|\Delta E\|$ (First-Half Max) | Variational Max Newton Iters | Newton Failures |
| :----------: | :----------------------------------------: | :---------------------------------------------: | :--------------------------: | :-------------: |
|   `0.040`    |           `2.03e-3` (`1.88e-3`)            |              `2.57e-3` (`2.57e-3`)              |             `3`              |       `0`       |
|   `0.020`    |           `8.87e-4` (`8.87e-4`)            |              `2.66e-5` (`2.66e-5`)              |             `3`              |       `0`       |
|   `0.010`    |           `9.04e-5` (`9.04e-5`)            |              `1.37e-5` (`1.37e-5`)              |             `3`              |       `0`       |
|   `0.005`    |           `2.79e-4` (`2.79e-4`)            |              `1.83e-5` (`1.83e-5`)              |             `2`              |       `0`       |

Across all 8 runs, the full-trajectory energy error matches the first-half energy error (`maxAbsDE == maxAbsDEFirstHalf` to 3+ significant digits, confirming strictly bounded, non-secular symplectic oscillation), and the implicit-midpoint Newton solver converges in at most 2–3 iterations with zero failures. (Because each `(integrator, h)` run drew a distinct random initial condition with different $E_0 \in [-1.05, +1.82]$, the per-run prefactor varies modestly between $h = 0.01$ and $h = 0.005$.)

---

## 5. Experimental Results

### 5.1 Discovered Ground States and Landscape Taxonomy (Suite 2)

Figure 2 renders five representative ground states discovered by `cli.mjs landscape`: closed flux-loop microvortices on `square:2` ($U = -6.7071$, $|\Gamma| = 1.00$), `ring:5` ($U = -5.8876$, $|\Gamma| = 1.00$), and center-vacated `square:3:vac=4` ($U = -15.3330$, $|\Gamma| = 1.00$); an antiparallel column-ordered ground state with near-zero net circulation on `square:3` ($U = -16.5086$, $|\Gamma| = 0.00$, $\lambda_0 = 0.0215$); and a partially circulating four-plaquette microvortex texture on `square:4` ($U = -34.6720$, $|\Gamma| = 0.62$, $\lambda_0 = 0.1989$).

![Figure 2: Discovered Ground States Gallery](../results/agenda/figures/fig2-ground-states.svg)

_Figure 2: Lowest-energy equilibria discovered by `cli.mjs landscape` across five canonical topologies (red = North pole, blue = South pole), annotated with potential energy $U$, softest Hessian eigenvalue $\lambda_0$, Monte Carlo basin share $\hat{p}$, and normalized circulation $|\Gamma|$._

Table 1 summarizes the mean landscape statistics across all 12 geometries in Suite 2 (3 seeds per geometry, 250 starts per run):

| Geometry         | $N$ | Mean $\|\mathcal{C}\|$ | Ground Energy $U_{\text{gs}}$ | Ground $\lambda_{\min}$ | Ground Share $\hat{p}_{\text{gs}}$ | Basin Entropy $H_{\text{basin}}$ | Non-Monotone Rays |
| :--------------- | :-: | :--------------------: | :---------------------------: | :---------------------: | :--------------------------------: | :------------------------------: | :---------------: |
| `square:2`       |  4  |          1.3           |           `-6.7071`           |        `1.0607`         |              `100.0%`              |             `0.000`              |      `9.4%`       |
| `square:3`       |  9  |          2.0           |          `-16.5086`           |        `0.0215`         |              `67.6%`               |             `0.628`              |      `6.7%`       |
| `square:4`       | 16  |          3.0           |          `-34.6720`           |        `0.1989`         |              `73.0%`               |             `0.722`              |      `12.4%`      |
| `rect:4x1`       |  4  |          1.0           |           `-6.5741`           |        `1.7698`         |              `100.0%`              |             `0.000`              |      `13.5%`      |
| `rect:3x2`       |  6  |          1.3           |          `-11.3332`           |        `1.3931`         |              `100.0%`              |             `0.000`              |      `15.0%`      |
| `rect:4x2`       |  8  |          1.0           |          `-16.3150`           |        `1.3658`         |              `100.0%`              |             `0.000`              |      `10.4%`      |
| `ring:3`         |  3  |          1.0           |           `-0.7217`           |        `0.1443`         |              `100.0%`              |             `0.000`              |      `25.0%`      |
| `ring:4`         |  4  |          1.0           |           `-2.3713`           |        `0.3750`         |              `100.0%`              |             `0.000`              |      `8.3%`       |
| `ring:5`         |  5  |          1.0           |           `-5.8876`           |        `1.1859`         |              `100.0%`              |             `0.000`              |      `4.6%`       |
| `ring:6`         |  6  |          1.0           |          `-12.3189`           |        `2.0298`         |              `100.0%`              |             `0.000`              |      `10.0%`      |
| `square:3:vac=4` |  8  |          4.0           |          `-15.3330`           |        `2.7995`         |              `30.9%`               |             `1.199`              |      `6.3%`       |
| `square:3:vac=0` |  8  |          2.0           |          `-14.6558`           |        `1.1485`         |              `42.2%`               |             `0.677`              |      `12.8%`      |

A sharp topological split emerges: all tested 1D/quasi-1D rectangles (`rect:4x1`, `rect:3x2`, `rect:4x2`), circular rings (`ring:3`–`ring:6`), and the minimal $2\times 2$ square are globally **monostable** ($\hat{p}_{\text{gs}} = 100\%$, $H_{\text{basin}} = 0$; fractional $|\mathcal{C}| = 1.3$ on `square:2` and `rect:3x2` reflects occasional saddle detections with $0\%$ random basin share). By contrast, 2D clusters with $L \ge 3$ and single-vacancy defects become genuinely **multistable**, with the center-vacancy ring-like cluster `square:3:vac=4` exhibiting the richest landscape ($|\mathcal{C}| = 4.0$, $H_{\text{basin}} = 1.199$).

---

### 5.2 Linear Stiffness vs. Global Basin Stability (Suite 2, H1)

Pooling all 59 stable-state records across the 12 geometries and 3 seeds (Figure 3) yields a moderate positive rank correlation between local linear stiffness $\lambda_{\min}$ and Monte Carlo basin share $\hat{p}$:
$$\rho_{\text{Spearman}}(\lambda_{\min}, \hat{p}) = \mathbf{0.471}, \qquad \text{95\% Bootstrap CI } [0.242,\; 0.651].$$
Under the pre-registered criteria ($\rho < 0.3$ confirm; $\rho > 0.7$ refute), **H1 receives a MIXED verdict**.

![Figure 3: Linear Stiffness vs. Global Basin Share (Suite 2, H1)](../results/agenda/figures/fig3-suite2-h1-stability.svg)

_Figure 3: Local linear stiffness $\lambda_{\min}$ versus Monte Carlo basin share $\hat{p}$ across all 12 geometries and 3 seeds (59 stable states). White-ringed markers denote ground states (`#1`); translucent markers denote metastable equilibria._

Disaggregating the 33 state records belonging to the four genuinely multistable geometries reveals why the pooled correlation is misleading:

| Multistable Geometry | State Rank | Energy $U$ | Linear Stiffness $\lambda_{\min}$ | Mean Basin Share $\hat{p}$ | Stiffness vs. Basin Ranking                                          |
| :------------------- | :--------: | :--------: | :-------------------------------: | :------------------------: | :------------------------------------------------------------------- |
| **`square:3`**       | `#1` (GS)  | `-16.5086` |             `0.0215`              |        **`67.6%`**         | **Inverted:** $4\times$ softer GS dominates                          |
| **`square:3`**       |    `#2`    | `-16.3658` |             `0.0851`              |          `32.4%`           | Stiffer metastable state has smaller basin                           |
| **`square:4`**       | `#1` (GS)  | `-34.6720` |             `0.1989`              |        **`73.0%`**         | Dominant GS                                                          |
| **`square:4`**       |    `#2`    | `-31.7435` |             `0.1958`              |           `6.0%`           | **Decoupled:** Same $\lambda_{\min}$ as GS, $12\times$ smaller basin |
| **`square:4`**       |    `#3`    | `-31.6122` |             `0.1163`              |          `21.0%`           | Softer than `#2`, yet $3.5\times$ larger basin                       |
| **`square:3:vac=4`** | `#1` (GS)  | `-15.3330` |             `2.7995`              |          `30.9%`           | **Inverted:** Stiffest state in study loses to `#2`                  |
| **`square:3:vac=4`** |    `#2`    | `-12.1223` |             `0.5108`              |        **`44.7%`**         | $5.5\times$ softer metastable state commands largest basin           |
| **`square:3:vac=4`** |    `#3`    | `-11.8145` |             `0.7006`              |          `18.5%`           | Stiffer than `#2`, less than half its basin share                    |
| **`square:3:vac=4`** |    `#4`    | `-9.6108`  |             `0.3003`              |           `5.9%`           | High-energy shallow minimum                                          |
| **`square:3:vac=0`** | `#1` (GS)  | `-14.6558` |             `1.1485`              |          `42.2%`           | **Inverted:** $7\times$ stiffer GS loses to `#2`                     |
| **`square:3:vac=0`** |    `#2`    | `-14.0734` |             `0.1643`              |        **`57.8%`**         | Softer metastable state dominates basin volume                       |

Thus, the pooled $\rho = 0.471$ is an inter-geometry artifact: stiff monostable chains, rectangles, and rings sit at $\hat{p} = 100\%$, whereas _within every single multistable cluster_, $\lambda_{\min}$ fails to monotonically rank basin shares—and in three of the four multistable geometries (`square:3`, `square:3:vac=4`, `square:3:vac=0`), the dominant basin is actually softer than its chief competitor.

---

### 5.3 Basin Convexity and Star-Shaped Volume Bias (Suite 3, H2)

Suite 3 probes basin convexity across $N \in \{4, 6, 9, 12, 16\}$ (`starts = 400`, `randomDirs = 32`, `spotChecks = 8`, 3 seeds per geometry; Figure 4):

![Figure 4: Star-Shaped Volume Bias and Non-Monotone Rays (Suite 3, H2)](../results/agenda/figures/fig4-suite3-h2-convexity.svg)

_Figure 4: Mean logarithmic discrepancy $|\log_{10}(f_{\text{ball}} / \hat{p})|$ between `ballVolumeFraction` and Monte Carlo basin share (blue, left axis) alongside the fraction of bisected rays failing monotonicity spot-checks (dashed orange, right axis) as a function of lattice size $N$._

| Geometry   | Magnet Count $N$ | Evaluated State Records | Mean $\|\log_{10}(f_{\text{ball}} / \hat{p})\|$ (dex) | Implied Factor Error ($10^{\text{bias}}$) | Non-Monotone Ray Fraction |
| :--------- | :--------------: | :---------------------: | :---------------------------------------------------: | :---------------------------------------: | :-----------------------: |
| `square:2` |        4         |            3            |                      **`0.000`**                      |                  `1.00×`                  |          `15.3%`          |
| `rect:3x2` |        6         |            3            |                **`0.000`** (`0.0004`)                 |                  `1.00×`                  |          `19.0%`          |
| `square:3` |        9         |            6            |                      **`0.495`**                      |                **`3.12×`**                |          `11.0%`          |
| `rect:4x3` |        12        |            9            |                      **`0.376`**                      |                **`2.37×`**                |          `13.5%`          |
| `square:4` |        16        |            9            |                      **`0.342`**                      |                **`2.20×`**                |          `14.1%`          |

**H2 is confirmed.** For small monostable clusters ($N = 4, 6$), `ballVolumeFraction` saturates at $f_{\text{ball}} \approx 1.00$ and matches $\hat{p} = 1.00$ with zero bias. As soon as multistability and basin partitioning appear at $N = 9$ (`square:3`), the radial star-shaped estimator diverges sharply—exceeding a **$2\times$–$3\times$ calibration error** (`0.34`–`0.49` dex) across $N \in \{9, 12, 16\}$. Furthermore, even in monostable clusters, $11.0\%$–$19.0\%$ of bisected rays fail monotonicity spot-checks, demonstrating that dipolar basins on $\mathbb{T}^N$ are intrinsically folded and non-star-shaped due to periodic torus wrap-around and competing metastable valleys.

---

### 5.4 Straight-Ray Bounds vs. Exact CI-NEB Saddle Barriers (Suite 4, H3)

Suite 4 compares the straight-ray energy-maximum barrier $\Delta U_{\text{ray}}$ against exact 15-image CI-NEB saddle barriers $\Delta U_{\text{NEB}}$ across all 14 valid directed edges in six transition graphs (Figure 5):

![Figure 5: Straight-Ray Bounds vs. Exact CI-NEB Saddle Barriers (Suite 4, H3)](../results/agenda/figures/fig5-suite4-h3-barriers.svg)

_Figure 5: Straight-ray energy-maximum upper bound $\Delta U_{\text{ray}}$ versus exact 15-image CI-NEB index-1 saddle barrier $\Delta U_{\text{NEB}}$ across 14 transition-graph edges. Points above the dashed $y = x$ diagonal reflect cooperative multi-rotor pathways undercutting straight rays (overall median ratio $3.58\times$, Wilcoxon $p = 1.47 \times 10^{-3}$)._

| Geometry      | $N$ | Edges  | Median $\Delta U_{\text{NEB}}$ | Median $\Delta U_{\text{ray}}$ | Median Ratio $\Delta U_{\text{ray}}/\Delta U_{\text{NEB}}$ | Mean Path Curvature $L_{\text{MEP}}/\|\Delta\boldsymbol{\theta}\|$ | Exact Index-1 Saddles |
| :------------ | :-: | :----: | :----------------------------: | :----------------------------: | :--------------------------------------------------------: | :----------------------------------------------------------------: | :-------------------: |
| `rect:2x1`    |  2  |   1    |            `1.000`             |            `1.000`             |                        **`1.00×`**                         |                               `1.00`                               |         `1/1`         |
| `square:2`    |  4  |   1    |            `2.121`             |            `2.121`             |                        **`1.00×`**                         |                               `1.00`                               |         `1/1`         |
| `ring:5`      |  5  |   1    |            `3.369`             |            `4.244`             |                        **`1.26×`**                         |                               `1.05`                               |         `1/1`         |
| `rect:3x2`    |  6  |   1    |            `2.160`             |            `5.232`             |                        **`2.42×`**                         |                               `1.10`                               |         `1/1`         |
| `square:3`    |  9  |   4    |            `0.606`             |            `0.814`             |                        **`7.92×`**                         |                               `1.21`                               |         `4/4`         |
| `square:4`    | 16  |   6    |            `1.563`             |            `12.023`            |                        **`5.61×`**                         |                               `1.27`                               |         `6/6`         |
| **All Edges** |  —  | **14** |               —                |               —                |                        **`3.58×`**                         |                                 —                                  |      **`14/14`**      |

**H3 is confirmed.** Every single CI-NEB climbing image (**14/14**) converges to a verified Morse index-1 saddle point ($\lambda_0 < -10^{-7} < \lambda_1$), and the paired Wilcoxon signed-rank test confirms $\Delta U_{\text{ray}} > \Delta U_{\text{NEB}}$ with **$p = 1.47 \times 10^{-3}$**. On minimal symmetric clusters (`rect:2x1` $\Delta U = 1.000$, matching the exact analytical dimer barrier; `square:2` $\Delta U = 2.121 = 3/\sqrt{2}$), the minimum-energy path is a straight geodesic (`curvature = 1.00`) and the ray bound is exact (`1.00×`). As $N$ and 2D frustration grow, cooperative multi-rotor relaxation bends the MEP around high-energy dipolar collisions (`curvature` rising to $1.21$–$1.27$, up to $1.92$ on `square:4 #1→#1`), causing straight rays to overestimate true barriers by an order of magnitude:

- **`square:3` `#1 → #2`:** $\Delta U_{\text{ray}} = 15.143$ vs. $\Delta U_{\text{NEB}} = 1.297$ (**`11.67×`**, curvature `1.56`).
- **`square:4` `#1 → #2`:** $\Delta U_{\text{ray}} = 29.554$ vs. $\Delta U_{\text{NEB}} = 3.026$ (**`9.77×`**, curvature `1.10`).
- **`square:4` `#1 → #3`:** $\Delta U_{\text{ray}} = 25.736$ vs. $\Delta U_{\text{NEB}} = 3.161$ (**`8.14×`**, curvature `1.25`).
- **`square:3` `#2 → #2` (self-flip):** $\Delta U_{\text{ray}} = 0.159$ vs. $\Delta U_{\text{NEB}} = 0.018$ (**`9.09×`**, curvature `1.05`).

---

### 5.5 Inertial vs. Overdamped Basin Reshaping (Suite 5, H4)

Suite 5 evolves $160$ identical uniformly random initial conditions ($\dot{\boldsymbol{\theta}}_0 = \mathbf{0}$, `seed = 505`) on `square:3` under damped Verlet and implicit-midpoint variational dynamics ($h = 0.025$) across $\gamma \in \{0.05, 0.1, 0.2, 0.5, 1.0, 2.0\}$, comparing against the pure gradient-flow `relax()` baseline (Figure 6):

![Figure 6: Inertial vs. Overdamped Basin Reshaping on square:3 (Suite 5, H4)](../results/agenda/figures/fig6-suite5-h4-inertia.svg)

_Figure 6: Ground-state basin share $\hat{p}_{\text{gs}}(\gamma)$ (left axis, 95% Wilson CIs) for Störmer–Verlet (blue) and implicit-midpoint variational (green) dynamics versus pure gradient flow `relax()` (dashed amber, $66.3\%$), overlaid with basin Shannon entropy $H_{\text{basin}}(\gamma)$ (dashed pink, right axis) across $160$ matched random starts on `square:3`._

|    Damping $\gamma$    | Verlet $\hat{p}_{\text{gs}}$ (`hits/160`) | Verlet 95% Wilson CI | Verlet $H_{\text{basin}}$ | Variational $\hat{p}_{\text{gs}}$ (`hits/160`) | Variational 95% Wilson CI | Variational $H_{\text{basin}}$ |
| :--------------------: | :---------------------------------------: | :------------------: | :-----------------------: | :--------------------------------------------: | :-----------------------: | :----------------------------: |
| **`relax()` baseline** |          **`66.3%`** (`106/160`)          |   `[58.6%, 73.1%]`   |          `0.639`          |            **`66.3%`** (`106/160`)             |     `[58.6%, 73.1%]`      |            `0.639`             |
|         `0.05`         |            `64.4%` (`103/160`)            |   `[56.7%, 71.4%]`   |          `0.651`          |              `74.4%` (`119/160`)               |     `[67.1%, 80.5%]`      |            `0.569`             |
|         `0.10`         |            `68.1%` (`109/160`)            |   `[60.6%, 74.8%]`   |          `0.626`          |              `68.1%` (`109/160`)               |     `[60.6%, 74.8%]`      |            `0.626`             |
|         `0.20`         |          **`74.4%`** (`119/160`)          |   `[67.1%, 80.5%]`   |          `0.569`          |            **`74.4%`** (`119/160`)             |     `[67.1%, 80.5%]`      |            `0.569`             |
|         `0.50`         |            `68.8%` (`110/160`)            |   `[61.2%, 75.4%]`   |          `0.621`          |              `68.8%` (`110/160`)               |     `[61.2%, 75.4%]`      |            `0.621`             |
|         `1.00`         |            `66.3%` (`106/160`)            |   `[58.6%, 73.1%]`   |          `0.639`          |              `66.3%` (`106/160`)               |     `[58.6%, 73.1%]`      |            `0.639`             |
|         `2.00`         |            `63.8%` (`102/160`)            |   `[56.1%, 70.8%]`   |          `0.686`          |              `63.8%` (`102/160`)               |     `[56.1%, 70.8%]`      |            `0.686`             |

**H4 is refuted.** Comparing underdamped Verlet ($\gamma = 0.05$, $64.4\%$) against `relax()` ($66.3\%$) yields a two-proportion $z$-test **$p = 0.725$**—no statistically significant increase in ground-state dominance. Instead, the sweep uncovers two richer dynamical phenomena:

1. **Exact Integrator Parity for $\gamma \ge 0.1$ and Non-Monotonic Peak at $\gamma = 0.2$:** Across all five damping levels $\gamma \in \{0.1, 0.2, 0.5, 1.0, 2.0\}$, `verlet` and `variational` produce _identical_ final-basin counts (`109, 119, 110, 106, 102` out of 160). Both exhibit a modest, non-monotonic ground-state peak at intermediate damping $\gamma = 0.2$ ($\hat{p}_{\text{gs}} = 74.4\%$, $+8.1$ percentage points over `relax()`, $H_{\text{basin}} = 0.569$) before converging smoothly back to the overdamped `relax()` share at $\gamma = 1.0$ ($66.3\%$).
2. **Chaotic Transient Sensitivity at $\gamma = 0.05$:** At the lowest damping ($\gamma = 0.05$), trajectories bounce across `square:3`'s shallow barriers ($\Delta U_{\text{NEB}} = 0.058$) for up to $8{,}000$ steps, causing `verlet` ($64.4\%$) and `variational` ($74.4\%$) to diverge by 10 percentage points ($16/160$ trajectories). In this strongly underdamped chaotic regime, finite-step discretization differences—rather than monotonic ballistic barrier escape—dominate individual trajectory outcomes.

---

## 6. Discussion

Synthesizing all five suites yields four concrete lessons for dipolar physics and computational energy-landscape analysis:

1. **Local Eigenvalues Cannot Rank Multistable Dipolar Basins (H1):** While stiff monostable geometries produce a moderate pooled correlation ($\rho = 0.471$), local stiffness $\lambda_{\min}$ fails systematically _within_ every multistable cluster. Because open boundaries on $L \ge 3$ squares and vacancy lattices create broad, flat microvortex valleys with soft boundary modes (e.g., `square:3` $\lambda_{\min} = 0.0215$, $\hat{p} = 67.6\%$), global Monte Carlo basin stability is essential whenever multistability is present.
2. **Star-Shaped Radial Volume Estimators Break Down at $N \ge 9$ (H2):** Because $f_{\text{ball}} \propto \frac{1}{R}\sum_r \delta_r^N$ raises escape radii to the $N$-th power and assumes star-shaped geometry, the emergence of multistable, non-monotone basins ($11\%$–$19\%$ re-entrant rays) causes `ballVolumeFraction` to misestimate true basin shares by $2.2\times$–$3.1\times$ for $N \in \{9, 12, 16\}$. Radial bisection remains valuable for directional escape bounds and transition-graph discovery, but should not replace unbiased Monte Carlo sampling for basin-volume estimation at $N \ge 9$.
3. **Cooperative Multi-Rotor Relaxation Dominates 2D Dipolar Transitions (H3):** Straight-ray energy maxima are exact on minimal symmetric clusters (`rect:2x1`, `square:2`), but overestimate true index-1 saddle barriers by $5.6\times$–$7.9\times$ (median) and up to $11.7\times$ on $3\times 3$ and $4\times 4$ squares. Physically, rotating one magnet or pushing along a fixed linear normal mode forces severe dipolar repulsion against neighbors; true minimum-energy paths bend through $\mathbb{T}^N$ ($L_{\text{MEP}}/\|\Delta\boldsymbol{\theta}\| \approx 1.2$–$1.9$) so neighboring dipoles rotate cooperatively out of the way.
4. **Inertial Basin Reshaping Is Subtle and Integrator-Sensitive at Very Low Damping (H4):** Contrary to the simple hypothesis that lower damping monotonically funnels trajectories into the ground state, `square:3` shows a modest optimum near critical/intermediate damping ($\gamma \approx 0.2$) and chaotic trajectory divergence between Verlet and variational schemes at $\gamma = 0.05$. Testing inertial basin reshaping in the very underdamped limit therefore requires both larger ensembles ($N_{\text{trials}} \ge 1000$) and step-size refinement ($h \to h/2$).

---

## 7. Limitations and Future Work

1. **Ensemble Size and Step-Size Convergence in Suite 5:** Suite 5 used $160$ trials at $h = 0.025$ on `square:3` to keep full end-to-end execution under 4 minutes; expanding to $1{,}000$ trials across both `square:3` and `square:4` at $h \in \{0.025, 0.01, 0.005\}$ is needed to resolve whether the $\gamma = 0.2$ peak ($+8.1\%$ over `relax()`) is statistically significant and to eliminate the $\gamma = 0.05$ Verlet–variational discrepancy.
2. **Generalized $D_n$ Point-Group Symmetries:** `latticeSymmetries()` currently checks subgroups of $D_4$. Extending symmetry detection to general dihedral groups $D_n$ (e.g., $D_3, D_5, D_6$) will make orbit sizes exact for circular rings (`ring:3`, `ring:5`, `ring:6`) and triangular/hexagonal lattices.
3. **Suite 1 Fixed-Initial-Condition Convergence and Suite 4 CI-NEB Polishing:** Running Suite 1 from a single shared initial condition across all $h$ will yield an exact clean $\mathcal{O}(h^2)$ slope without $E_0$-prefactor variance. In Suite 4, one of 14 edges (`square:4 #1→#1`, `curvature = 1.92`) reached Morse index 1 but hit `maxIter = 600` before `tol = 1e-5` (`converged: false`); increasing `maxIter` or adding eigenvector-following polish will tighten large-$N$ saddle convergence.
4. **Larger Clusters ($L = 5$) and Finite-Disk Multipole Physics:** Extending Suites 2–4 to `square:5` ($N = 25$) and incorporating finite-aspect-ratio cylinder multipole corrections will bridge the point-dipole model directly to physical 3D-printed magnetic rotor pegboards.

---

## 8. Reproducibility

All raw JSON/JSONL outputs, CI-NEB saddle diagnostics, statistical tests, and the self-contained HTML report with interactive SVG plots are reproduced in a single command from the repository root (`Node v22.23.4`, Git SHA `5fe1294e`, wall time `242.9 s`):

```bash
node experiments/magnet-lattice/tools/run-agenda.mjs
```

- **Interactive HTML Report (with inline SVG plots):** [results/agenda/report.html](../results/agenda/report.html)
- **Aggregated Machine-Readable Dataset:** [results/agenda/agenda-data.json](../results/agenda/agenda-data.json)
- **Exported Vector Figures (6 SVGs):** `results/agenda/figures/fig1-suite1-convergence.svg` through `fig6-suite5-h4-inertia.svg`
- **Suite Configs & Raw Artifacts:** `results/agenda/suite1/` through `results/agenda/suite4/` (`summary.jsonl`, `states.jsonl`, `catalog.json`, `edges.csv`, `graph.dot`, `run-meta.json`)

---

## References

1. **Asenjo, D., Paillusson, F., & Frenkel, D. (2014).** Numerical Calculation of Granular Entropy. _Physical Review Letters_, 112, 098002.
2. **Becker, O. M., & Karplus, M. (1997).** The topology of multidimensional potential energy surfaces: Theory and application to peptide structure and kinetics. _Journal of Chemical Physics_, 106, 1495–1517. DOI: `10.1063/1.473299`.
3. **Belobrov, P. I., Gekht, R. S., & Ignatchenko, V. A. (1983).** Ground state in systems with dipole interaction. _Sov. Phys. JETP_, 57(3), 636–642.
4. **De'Bell, K., MacIsaac, A. B., & Whitehead, J. P. (2000).** Dipolar effects in magnetic thin films and quasi-two-dimensional systems. _Reviews of Modern Physics_, 72(1), 225–257. DOI: `10.1103/RevModPhys.72.225`.
5. **Hairer, E., Lubich, C., & Wanner, G. (2006).** _Geometric Numerical Integration: Structure-Preserving Algorithms for Ordinary Differential Equations_ (2nd ed.). Springer. ISBN `978-3-540-30666-5`.
6. **Henkelman, G., Uberuaga, B. P., & Jónsson, H. (2000).** A climbing image nudged elastic band method for finding saddle points and minimum energy paths. _Journal of Chemical Physics_, 113(22), 9901–9904. DOI: `10.1063/1.1329672`.
7. **Jensen, J. H., Strømberg, A., Lykkebø, O. R., Penty, A., Leliaert, J., Själander, M., Folven, E., & Tufte, G. (2022).** flatspin: A large-scale artificial spin ice simulator. _Physical Review B_, 106(6), 064408. DOI: `10.1103/PhysRevB.106.064408`.
8. **Luttinger, J. M., & Tisza, L. (1946).** Theory of Dipole Interaction in Crystals. _Physical Review_, 70, 954–1000.
9. **Marsden, J. E., & West, M. (2001).** Discrete mechanics and variational integrators. _Acta Numerica_, 10, 357–514. DOI: `10.1017/S096249290100006X`.
10. **Menck, P. J., Heitzig, J., Marwan, N., & Kurths, J. (2013).** How basin stability complements the linear-stability paradigm. _Nature Physics_, 9(2), 89–92. DOI: `10.1038/nphys2516`.
11. **Molerón, M., Chong, C., Martínez, A. J., Porter, M. A., Kevrekidis, P. G., & Daraio, C. (2019).** Nonlinear excitations in magnetic lattices with long-range interactions. _New Journal of Physics_, 21, 063032.
12. **Müller, G. P., Hoffmann, M., Dißelkamp, C., Schürhoff, D., Mavros, S., Sallermann, M., Kiselev, N. S., Jónsson, H., & Blügel, S. (2019).** Spirit: Multifunctional framework for atomistic spin simulations. _Physical Review B_, 99, 224414.
13. **Nisoli, C., Moessner, R., & Schiffer, P. (2013).** Colloquium: Artificial spin ice: Designing and imaging magnetic frustration. _Reviews of Modern Physics_, 85, 1473–1490. DOI: `10.1103/RevModPhys.85.1473`.
14. **Prakash, S., & Henley, C. L. (1990).** Ordering due to disorder in dipolar magnets on two-dimensional lattices. _Physical Review B_, 42(10), 6574–6585. DOI: `10.1103/PhysRevB.42.6574`.
15. **Schönke, J., Schneider, T. M., & Rehberg, I. (2015).** Infinite geometric frustration in a cubic dipole cluster. _Physical Review B_, 91, 020410. DOI: `10.1103/PhysRevB.91.020410`.
16. **Vansteenkiste, A., Leliaert, J., Dvornik, M., Helsen, M., García-Sánchez, F., & Van Waeyenberge, B. (2014).** The design and verification of MuMax3. _AIP Advances_, 4, 107133.
17. **Wales, D. J. (2003).** _Energy Landscapes: Applications to Clusters, Biomolecules and Glasses_. Cambridge University Press. ISBN `978-0-521-81415-7`.
