# Magnet Lattice — Publishable Research and Experiment Agenda

## 1. Research Thesis & Target Venues

### Central Scientific Question

_In finite, open-boundary 2D lattices of freely rotating magnetic dipoles, how do cluster geometry, frustration, and finite rotational inertia decouple **local linear stability** ($\lambda_{\min}$) from **global basin geometry** (Monte Carlo basin share, directional escape radii, ray monotonicity, and inter-basin barriers), and when do low-cost 1D ray probes faithfully capture high-dimensional energy-landscape topology?_

Finite 2D dipolar clusters sit between the continuously degenerate infinite-lattice limit (Belobrov–Gekht–Ignatchenko / Prakash–Henley) and discrete Ising-like artificial spin ice. Because every rotor has a continuous angle $\theta_i \in S^1$, open boundaries lift continuous microvortex degeneracies into a rugged landscape of multistable minima, soft modes, and folded basins. Systematically quantifying this landscape—and contrasting overdamped gradient-flow basins with inertial damped-Lagrangian basins—yields concrete, falsifiable results for both condensed-matter / nonlinear-dynamics physics and computational energy-landscape methodology.

### Target Publication Venues

1. **_Physical Review E_ (APS — Statistical, Nonlinear, Biological, and Soft Matter Physics):** Primary physics target. Values rigorous finite-size scaling, phase/regime diagrams, statistical error bars, and clear connection to dipolar spin lattices and nonlinear basin stability.
1. **_Chaos: An Interdisciplinary Journal of Nonlinear Science_ (AIP):** Strong fit if the paper emphasizes basin-of-attraction geometry, non-monotone/folded basin boundaries, and inertial vs. overdamped basin reshaping in coupled Hamiltonian/damped rotor networks.
1. **_Journal of Open Source Software_ (JOSS) or _Computer Physics Communications_ (CPC):** Complementary software/methods venue if packaged with the validated Node.js CLI, CI-NEB saddle finder, and interactive browser lab.
1. **Preprint classification:** `cond-mat.stat-mech` (primary) with cross-lists to `nlin.CD` (Chaotic Dynamics) and `physics.comp-ph`.

---

## 2. Research Questions & Falsifiable Hypotheses

Tied directly to the four literature gaps identified in [prior-work.md](./prior-work.md):

1. **RQ1 (Linear vs. Non-Local Stability — Gap 1):** Does linear stiffness ($\lambda_{\min}$) predict global basin stability ($\hat{p}$) or single-core escape radius ($\delta_{\text{single}}^{\min}$) in finite 2D dipolar clusters?
    - **H1:** In frustrated open square clusters ($L \times L$ for $L \ge 3$) and vacancy-defected lattices, $\lambda_{\min}$ is weakly or negatively correlated with Monte Carlo basin share $\hat{p}$ (Spearman $\rho < 0.3$): ground-state or near-ground vortex/microvortex states with soft boundary modes ($\lambda_{\min} \ll \lambda_{\max}$) still command a dominant share of configuration-space volume, whereas stiffer higher-energy metastable states have smaller basins.
    - _Confirm:_ Spearman $\rho(\lambda_{\min}, \hat{p}) < 0.3$ across $L \in \{3, 4, 5\}$ with 95% bootstrap CI excluding large positive correlation, and ground-state $\hat{p}$ remaining largest despite low $\lambda_{\min}$.
    - _Refute:_ Strong monotonic positive correlation ($\rho > 0.7$) across geometries showing linear stiffness suffices to rank global stability.

1. **RQ2 (Basin Convexity & Star-Shaped Volume Bias — Gap 2):** How accurately does the star-shaped radial estimator `ballVolumeFraction` ($f_{\text{ball}}$) approximate unbiased Monte Carlo basin stability ($\hat{p}$) as $N$ grows?
    - **H2:** Because $f_{\text{ball}} \propto \frac{1}{R}\sum \delta_r^N$ amplifies the largest ray radii exponentially in $N$ and assumes star-shaped basins, the ratio $f_{\text{ball}} / \hat{p}$ diverges systematically with $N$ as the fraction of non-monotone rays (`nonMonotone / totalRays`) increases, failing cleanly above a critical cluster size $N_c \approx 9\text{--}16$.
    - _Confirm:_ Statistically significant growth in $|\log(f_{\text{ball}} / \hat{p})|$ and non-monotone ray fraction with $N$, with calibration error exceeding $2\times$ for $N \ge 16$.
    - _Refute:_ $f_{\text{ball}}$ remains within $\pm 25\%$ of $\hat{p}$ up to $N = 25$ and non-monotone rays stay below $5\%$.

1. **RQ3 (Ray-Maximum Barriers vs. True Saddle Heights — Gap 3):** How tight is the straight-ray energy maximum ($\Delta U_{\text{ray}}$) compared to true index-1 minimum-energy-path (MEP / CI-NEB) saddle barriers ($\Delta U_{\text{NEB}}$)?
    - **H3:** For 2-magnet and quasi-1D chain geometries, the softest normal-mode ray matches $\Delta U_{\text{NEB}}$ within $10\%$; for 2D frustrated clusters ($L \ge 3$), cooperative multi-rotor relaxation along curved paths undercuts the straight-ray bound so that $\Delta U_{\text{ray}} / \Delta U_{\text{NEB}}$ grows systematically with $N$ (exceeding $1.5\times$ by $L = 4$).
    - _Confirm:_ Median barrier ratio $\Delta U_{\text{ray}} / \Delta U_{\text{NEB}} > 1.5$ for $L = 4$ with Wilcoxon signed-rank $p < 0.01$.
    - _Refute:_ Straight normal-mode rays remain within $15\%$ of CI-NEB barriers across all tested 2D clusters.

1. **RQ4 (Inertial vs. Overdamped Basin Reshaping — Gap 4):** How does finite rotational inertia (parameterized by dimensionless damping $\tilde{\gamma} = \gamma / \sqrt{I k m^2}$) alter basin-of-attraction shares relative to pure gradient flow (`relax`)?
    - **H4:** In the underdamped regime ($\tilde{\gamma} \lesssim 0.2$), inertial overshoot allows trajectories initialized inside shallow metastable gradient-flow basins to traverse low barriers and settle into deeper ground-state basins, increasing the ground-state basin share $\hat{p}_{\text{gs}}(\tilde{\gamma})$ relative to the overdamped limit ($\tilde{\gamma} \to \infty$ / `relax()`).
    - _Confirm:_ Statistically significant increase in $\hat{p}_{\text{gs}}(\tilde{\gamma})$ as $\tilde{\gamma}$ decreases from $2.0$ to $0.05$ across $L \in \{3, 4\}$ (two-proportion $z$-test / permutation test $p < 0.01$), converging back to the `relax()` share at high $\tilde{\gamma}$.
    - _Refute:_ $\hat{p}_{\text{gs}}(\tilde{\gamma})$ is invariant (within binomial SE) across $\tilde{\gamma} \in [0.05, 2.0]$, or decreases due to chaotic trapping in higher-energy basins.

---

## 3. Experimental Program (CLI-Driven Studies)

All five suites are designed to execute via the Node.js CLI specified in [cli-plan.md](./cli-plan.md).

### Suite 1: Baseline & Validation Suite

- **Goal:** Establish numerical credibility against analytical benchmarks and verify Node.js/Playwright parity.
- **Experiments:**
    - 2-magnet dimer (`rect:2x1`): verify ground state $U = -2$, Hessian $[[2,1],[1,2]]$, normal modes $\omega = 1, \sqrt{3}$, mode escape radii $\delta = \pi/\sqrt{2}$, and barriers $\Delta U = 1, 3$.
    - $2\times 2$ square (`square:2`): verify microvortex ground state and $D_4 \times \mathbb{Z}_2$ orbit counts.
    - Symplectic integration convergence: `verlet` vs. `variational` across $h \in \{0.04, 0.02, 0.01, 0.005\}$ for $T = 200$ time units, confirming $\mathcal{O}(h^2)$ energy-error scaling and non-secular bounds.
- **CLI command:** `node tools/cli.mjs verify` and `sweep` over $h$.
- **Budget:** $< 1$ minute on 4 CPU cores.

### Suite 2: Geometry & Frustration Regime Mapping (Tests H1)

- **Goal:** Map stationary-point multiplicity $|\mathcal{C}|$, saddle fraction, order parameters ($M_{\text{net}}, \Gamma, M_{\text{stag}}$), $\lambda_{\min}$, and basin shares across lattice topologies.
- **Independent variables:**
    - Square clusters `square:L` for $L \in \{2, 3, 4, 5\}$ ($N \in \{4, 9, 16, 25\}$).
    - Aspect-ratio rectangles `rect:WxH` with $W \times H \in \{4\times 1, 6\times 1, 4\times 2, 6\times 2, 5\times 3\}$ (probing the ferromagnetic-chain to 2D-vortex crossover).
    - Circular rings `ring:N` for $N \in \{3, 4, 5, 6, 8\}$ (odd vs. even geometric frustration).
    - Single-vacancy defects in `square:4` (removing corner, edge, or interior magnet).
- **Fixed controls:** $k = m = I = 1.0$, `starts = 2000` (500 for $L = 5$), `randomDirs = 32`, `bisectTol = 2e-3`, `spotChecks = 6`.
- **Seeds:** 5 independent seeds per geometry.
- **Dependent metrics:** $|\mathcal{C}|$, $\lambda_{\min}$, $\hat{p} \pm \text{SE}$, $\delta_{\text{single}}^{\min}$, $\delta_{\text{mode}}^{\min}$, $M_{\text{net}}$, $\Gamma$, $M_{\text{stag}}$.
- **Budget:** ~15–45 minutes on 8 CPU cores via `worker_threads`.

### Suite 3: Basin Convexity & Scaling Study (Tests H2)

- **Goal:** Quantify how `ballVolumeFraction`, `nonMonotoneRays`, and Monte Carlo basin share $\hat{p}$ scale with $N$ and ray count $R_{\text{dirs}}$.
- **Independent variables:** `square:2`, `rect:3x2`, `square:3`, `rect:4x3`, `square:4` ($N \in \{4, 6, 9, 12, 16\}$); `randomDirs` $\in \{8, 32, 128\}$; `spotChecks = 8`.
- **Fixed controls:** $N_{\text{rand}} = 5000$ random starts per geometry for high-precision $\hat{p}$ reference; `bisectTol = 1e-3`.
- **Seeds:** 10 seeds per $(N, R_{\text{dirs}})$ cell.
- **Dependent metrics:** $f_{\text{ball}} / \hat{p}$, non-monotone ray fraction, escape-radius distribution quantiles.
- **Budget:** ~30–60 minutes on 8 CPU cores.

### Suite 4: Barrier Ablation — Ray-Max vs. CI-NEB Saddles (Tests H3)

- **Goal:** Compare the lab's existing straight-ray barrier (`_barrier()`) against exact index-1 saddle barriers computed by a newly added CI-NEB module (`src/model/neb.js`, 15–25 images on $\mathbb{T}^N$).
- **Independent variables:** Every directed edge $(u \to v)$ in the transition graphs of `rect:2x1`, `square:2`, `ring:5`, `square:3`, and `square:4`.
- **Fixed controls:** CI-NEB spring constant $k_{\text{neb}} = 1.0$, force tolerance $10^{-6}$, verified by checking that the converged climbing image has exact Morse index 1 (one negative Hessian eigenvalue $\lambda_0 < -10^{-7}$ and $\lambda_1 > 10^{-7}$).
- **Dependent metrics:** $\Delta U_{\text{ray}}$, $\Delta U_{\text{NEB}}$, ratio $\Delta U_{\text{ray}} / \Delta U_{\text{NEB}}$, path arc-length ratio $L_{\text{MEP}} / \|\Delta\boldsymbol{\theta}\|_2$.
- **Budget:** ~10–20 minutes on 8 CPU cores.

### Suite 5: Inertial vs. Overdamped Basin Reshaping & Integrator Robustness (Tests H4)

- **Goal:** Measure how finite damping $\gamma$ alters basin shares compared to gradient descent (`relax`), and verify integrator invariance (`verlet` vs. `variational`).
- **Independent variables:** $\gamma \in \{0.05, 0.1, 0.2, 0.5, 1.0, 2.0\}$ on `square:3` and `square:4`; `integrator` $\in \{\text{verlet}, \text{variational}\}$; `h` $\in \{0.01, 0.02\}$.
- **Fixed controls:** 1000 identical uniformly random initial angle configurations (zero initial velocity $\dot{\boldsymbol{\theta}}_0 = \mathbf{0}$) evolved until $T + \max_i|\tau_i| < 10^{-7}$, then polished with `relax()` and matched modulo $D_4 \times \mathbb{Z}_2$.
- **Dependent metrics:** $\hat{p}_{\text{gs}}(\gamma)$, Shannon entropy of basin-share distribution $H_{\text{basin}}(\gamma) = -\sum_c \hat{p}_c \log \hat{p}_c$, settling time $t_{\text{settle}}(\gamma)$, and `verlet` vs. `variational` final-basin agreement rate.
- **Budget:** ~20–40 minutes on 8 CPU cores.

---

## 4. Metrics, Statistical Analysis & Figure Plan

### New Observables to Add to Codebase / CLI

1. **Basin entropy:** $H_{\text{basin}} = -\sum_{c \in \mathcal{C}} \hat{p}_c \ln \hat{p}_c$ (quantifies landscape multistability / ruggedness).
1. **Morse index:** Count of Hessian eigenvalues $< -10^{-7}$ (distinguishes index-1 transition saddles from higher-index saddles).
1. **CI-NEB saddle barrier & path curvature:** $\Delta U_{\text{NEB}}$ and arc-length ratio $L_{\text{MEP}} / \|\Delta\boldsymbol{\theta}\|_2$ (from new `src/model/neb.js`).
1. **Participation ratio of normal modes:** $\operatorname{PR}(\mathbf{v}_k) = \left(\sum_i v_{k,i}^4\right)^{-1} \in [1, N]$ (distinguishes bulk vs. corner/edge-localized soft modes).

### Statistical Methodology

- **Uncertainty quantification:** Binomial Wilson score 95% confidence intervals for basin shares $\hat{p}$; 10,000-resample BCa bootstrap CIs for Spearman correlations, median barrier ratios, and $f_{\text{ball}} / \hat{p}$.
- **Hypothesis testing:** Wilcoxon signed-rank test for paired ray vs. CI-NEB barriers (H3); two-proportion $z$-test / permutation test for inertial vs. overdamped $\hat{p}_{\text{gs}}$ (H4); Benjamini–Hochberg FDR correction ($\alpha = 0.05$) across multi-geometry comparisons.
- **Scaling fits:** Weighted least-squares and log-log regression for $|\mathcal{C}(N)|$ and $\Delta U_{\text{ray}}/\Delta U_{\text{NEB}}$ vs. $N$, reporting $R^2$ and residual diagnostics.

### Planned Figures & Tables

| Artifact     | Content                                                                                                                                                                             | Data Source / CLI Command                                    |
| :----------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------- |
| **Figure 1** | System schematic: 2D dipole geometry, coupling-matrix heatmap, eigen-spectrum, and transition graph for `square:3`                                                                  | `cli.mjs render --input results/suite2/square3/catalog.json` |
| **Figure 2** | Linear vs. global stability scatter ($\lambda_{\min}$ vs. $\hat{p}$ and $\delta_{\text{single}}^{\min}$) across `square:L`, `rect:WxH`, and `ring:N` (tests H1)                     | Suite 2 `states.jsonl`                                       |
| **Figure 3** | Basin convexity breakdown: $f_{\text{ball}} / \hat{p}$ and non-monotone ray fraction vs. $N$ (tests H2)                                                                             | Suite 3 `states.jsonl`                                       |
| **Figure 4** | Ray-maximum barrier $\Delta U_{\text{ray}}$ vs. exact CI-NEB saddle height $\Delta U_{\text{NEB}}$ and example curved MEP (tests H3)                                                | Suite 4 `barriers.jsonl`                                     |
| **Figure 5** | Inertial basin reshaping: ground-state share $\hat{p}_{\text{gs}}(\tilde{\gamma})$ and basin entropy $H_{\text{basin}}(\tilde{\gamma})$ vs. damping $\tilde{\gamma}$ (tests H4)     | Suite 5 `summary.jsonl`                                      |
| **Table 1**  | Quantitative summary of all tested geometries ($N$, $\lvert\mathcal{C}\rvert$, $U_{\text{gs}}$, $\lambda_{\min}$, $\hat{p}_{\text{gs}}$, $H_{\text{basin}}$, non-monotone fraction) | Suite 2 & Suite 3 aggregated CSV                             |

---

## 5. Theoretical & Analytical Extensions

1. **Hessian trace identity & stability bound:** Formalize and exploit the exact identity $\operatorname{Tr}(H(\boldsymbol{\theta})) = -2 U(\boldsymbol{\theta})$ (derived in [algorithm-and-math.md](./algorithm-and-math.md) §3.2), which bounds the mean normal-mode squared frequency $\overline{\omega^2} = -2U(\boldsymbol{\theta}^*)/(NI)$ and proves that no positive-definite equilibrium can exist with $U \ge 0$.
1. **Generalized point-group symmetry ($D_n$):** Extend `latticeSymmetries()` in `src/model/analysis.js` beyond $D_4$ to arbitrary cyclic/dihedral groups $D_n$ (e.g., $D_3, D_5, D_6$ for rings and triangular clusters) so degeneracy and orbit sizes are exact on non-square geometries.
1. **Closed-form small-cluster benchmarks:** Derive analytic equilibrium manifolds, Hessian spectra, and index-1 saddle barriers for the $2\times 2$ square (1-parameter microvortex vs. finite-cluster boundary lifting) and equilateral 3-magnet triangle (`ring:3`) as exact reference points for the numerical suites.
1. **Continuous-to-discrete degeneracy crossover:** Perturbatively analyze how open-boundary dipole sums lift the Prakash–Henley continuous ground-state mode of an $L \times L$ square lattice, predicting the finite-size scaling of the softest mode $\lambda_0(L)$ as $L$ increases.

---

## 6. Paper Blueprint

### Working Title Candidates

1. _Linear Stiffness vs. Global Basin Geometry in Finite Two-Dimensional Dipolar Rotor Lattices_
1. _Energy Landscapes, Folded Basins, and Inertial Reshaping in Planar Arrays of Rotating Magnets_
1. _Probing Frustrated Dipolar Rotor Landscapes: From Ray Bisection to Exact Saddle Pathways_

### Draft Abstract Pitch

Arrays of freely rotating magnetic disks on planar lattices realize a clean, tunable testbed for long-range anisotropic interactions, geometric frustration, and multistable nonlinear dynamics. While infinite-lattice dipolar ground states and binary artificial spin ice are well understood, the global potential-energy landscape and basin-of-attraction geometry of finite, continuous-angle dipolar clusters remain poorly characterized. Using a symplectic variational solver, symmetry-reduced equilibrium cataloguing, directional escape-radius bisection, and climbing-image nudged elastic band (CI-NEB) saddle searches, we map the stationary points, transition graphs, and basin geometries of square, rectangular, ring, and vacancy-defected 2D dipole arrays. We show that local linear stiffness ($\lambda_{\min}$) decouples sharply from global Monte Carlo basin stability in frustrated clusters, quantify how non-monotone basin boundaries cause star-shaped radial volume estimators to diverge with system size, and measure how cooperative multi-rotor pathways undercut straight-ray barrier bounds. Finally, we demonstrate that finite rotational inertia systematically reshapes basin-of-attraction shares relative to overdamped gradient flow, favoring deeper ground states via ballistic barrier crossing.

### Section-by-Section Outline

1. **Introduction:** Macroscopic magnetic rotor arrays, bridge between dipolar $XY$ models and artificial spin ice, and the gap between linear and global basin stability.
1. **Model & Symmetries:** Coplanar $r^{-3}$ dipole Hamiltonian, analytic gradient/Hessian, trace identity $\operatorname{Tr}(H) = -2U$, and $D_n \times \mathbb{Z}_2$ symmetry reduction.
1. **Numerical Methods:** Symplectic Verlet & implicit-midpoint Lagrange–d'Alembert integrators, hybrid GD+Newton relaxation, ray bisection with monotonicity checks, star-shaped volume estimation, and CI-NEB saddle refinement.
1. **Validation & Small-Cluster Benchmarks:** Analytical dimer, $2\times 2$ square, and $\mathcal{O}(h^2)$ symplectic energy conservation checks.
1. **Results — Landscape Topology & Basin Geometry:** Suites 2–4 (H1: $\lambda_{\min}$ vs. $\hat{p}$; H2: $f_{\text{ball}}$ bias & non-monotone rays; H3: ray vs. CI-NEB barriers).
1. **Results — Inertial Basin Reshaping:** Suite 5 (H4: $\hat{p}_{\text{gs}}(\tilde{\gamma})$ and basin entropy vs. damping, Verlet vs. variational parity).
1. **Discussion, Limitations & Future Work:** Point-dipole vs. finite-disk multipole corrections, experimental validation on 3D-printed magnet pegboards, and WebWorker/GPU scaling.
1. **Reproducibility Statement:** Open-source ES6 codebase, deterministic Node.js CLI commands, `run-meta.json` manifests, and archived sweep configs.

---

## 7. Threats to Validity, Risks & Execution Roadmap

### Key Risks & Mitigations

| Risk                                            | Impact                                                                               | Mitigation                                                                                                                                                |
| :---------------------------------------------- | :----------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Incomplete cataloguing at large $N$**         | Underestimated $\lvert\mathcal{C}\rvert$ and biased transition graphs                | Track discovery curves (new states vs. starts), use warm-started boundary sweeps, and report Chao1/unseen-state bounds.                                   |
| **Point-dipole idealization**                   | Physical 3D-printed disks have finite aspect ratio ($r/D$ multipoles)                | Explicitly scope the paper to the classical point-dipole model; note finite-disk multipole corrections as future work.                                    |
| **Integrator / step-size artifacts in Suite 5** | Chaotic trajectories sensitive to $h$ could masquerade as inertial physics           | Cross-check every $\tilde{\gamma}$ with both `verlet` and `variational` at $h$ and $h/2$, requiring statistical invariance of $\hat{p}(\tilde{\gamma})$.  |
| **Non-$D_4$ symmetry omission**                 | Overcounting degenerate states on rings / triangular lattices                        | Implement generalized $D_n$ symmetry detection before running Suite 2 on rings/triangles.                                                                 |
| **Unify saddle thresholds**                     | Threshold mismatch ($-10^{-7}$ vs. $-10^{-9}$) could misclassify near-marginal modes | Standardize on a single documented threshold ($\lambda < -10^{-7}$ for unstable, $\lvert\lambda\rvert \le 10^{-6}$ for marginal) and inspect sensitivity. |

### Phased Execution Roadmap

1. **Phase 1 (Weeks 1–2) — CLI, PRNG & Validation:** Implement `src/math/prng.js`, `src/model/presets.js`, `tools/cli.mjs`, and `tools/worker.mjs`; run Suite 1 and Playwright parity verification.
1. **Phase 2 (Weeks 3–4) — Extensions & Pilot Sweeps:** Add generalized $D_n$ symmetry support and `src/model/neb.js` (CI-NEB); run small-scale pilots of Suites 2–5 to calibrate `starts`, `randomDirs`, and runtime budgets.
1. **Phase 3 (Weeks 5–7) — Full Experiments & Theory:** Execute full Suites 2–5 with archived configs and `run-meta.json` manifests; complete analytical small-cluster derivations and finite-size $\lambda_0(L)$ scaling analysis.
1. **Phase 4 (Weeks 8–10) — Figures, Writing & Reproducibility Package:** Generate Figures 1–5 and Table 1 directly from CLI outputs, draft manuscript for _Physical Review E_ / _Chaos_, and bundle a one-command reproduction script.
