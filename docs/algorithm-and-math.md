# Magnet Lattice — Algorithm and Mathematical Formulation

## 1. Overview & Problem Statement

The **Magnet Lattice** lab (`experiments/magnet-lattice`) models a 2D planar array of $N$ identical cylindrical magnetic disks pinned at fixed positions on a plane (typically an integer square lattice $\mathbb{Z}^2$). Each disk is free to rotate about its vertical axis, giving a single continuous angular degree of freedom $\theta_i \in S^1 \cong [-\pi, \pi)$ per magnet. Pairs of magnets interact via the classical 3D point-dipole–dipole potential restricted to coplanar orientations, decaying as $r_{ij}^{-3}$.

The codebase implements four coupled mathematical workflows:

1. **Hamiltonian / Damped Lagrangian Dynamics** (`src/model/physics.js`, `src/model/integrator.js`): Evolves $(\boldsymbol{\theta}, \dot{\boldsymbol{\theta}}) \in \mathbb{T}^N \times \mathbb{R}^N$ using either Velocity-Verlet (with semi-implicit viscous damping) or an implicit-midpoint variational integrator (with discrete Lagrange–d'Alembert forcing and Newton iteration on the analytic Hessian).
1. **Equilibrium Relaxation & Normal-Mode Analysis** (`src/model/analysis.js`, `src/math/linalg.js`): Locates local stationary points of $U(\boldsymbol{\theta})$ via a hybrid Armijo gradient-descent + guarded Newton polish solver, then solves the linearized eigenproblem $H(\boldsymbol{\theta}^*)\mathbf{v}_k = \omega_k^2 I\,\mathbf{v}_k$ via cyclic Jacobi rotations to obtain normal-mode frequencies, mode shapes, and the normalized coupling matrix $C$.
1. **Symmetry-Reduced Potential Energy Landscape (PEL) Cataloguing** (`MinimaSweep` in `src/model/analysis.js`): Explores the stationary points of $U(\boldsymbol{\theta})$ from structured and uniformly random initial conditions, deduplicating configurations modulo the lattice point-group symmetries $G_{\text{pos}} \le D_4$ extended by global dipole inversion $\mathbb{Z}_2$.
1. **Basin-of-Attraction Geometry & Transition Graph** (`BasinAnalysis`, `ballVolumeFraction`, `transitionGraph` in `src/model/analysis.js`): Characterizes each stable minimum's basin via Monte Carlo hit shares, ray bisection along single-core axes, normal-mode eigenvectors, and random unit directions on $S^{N-1}$, estimating ray-maximum energy barriers, star-shaped volume fractions, monotonicity flags, and inter-basin connectivity.

```mermaid
flowchart LR
    A["Lattice Layout<br/>r_i, θ_i(0), params (k, m, I, γ)"] --> B["Pair Precomputation<br/>buildPairs(): (i, j, φ_ij, c_ij)"]
    B --> C["Dynamics<br/>verletStep() / variationalStep()"]
    B --> D["Equilibrium & Modes<br/>relax() → analyze()"]
    B --> E["Landscape Sweep<br/>MinimaSweep (D4 × Z2 dedup)"]
    E --> F["Basin Probing<br/>BasinAnalysis (bisection + checks)"]
    F --> G["Warm-Start Sweep & Relink<br/>relinkBasinTargets()"]
    C --> H["Live Diagnostics<br/>E, T, U, L, ΔE/E0 + Canvas"]
    D --> I["Coupling Heatmap, Spectrum<br/>& Mode Animation"]
    G --> J["Transition Graph &<br/>JSON Catalog Export"]
```

---

## 2. Notation & Parameter Reference

| Symbol                              | Code Identifier & Source                                                          | Domain / Units                                                           | Default & UI Range                                                    | Interpretation                                                                                  |
| :---------------------------------- | :-------------------------------------------------------------------------------- | :----------------------------------------------------------------------- | :-------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| $N$                                 | `lattice.count` (`src/model/lattice.js:133`)                                      | $\mathbb{Z}_{\ge 0}$                                                     | 2 (initial demo in `src/main.js:1327`)                                | Number of magnetic disks                                                                        |
| $\mathbf{r}_i = (x_i, y_i)$         | `mg.cell` / `lattice.cellPositions()` (`src/model/lattice.js:147`)                | $\mathbb{Z}^2$ (snap on) or $10^{-3}\mathbb{Z}^2$ (snap off); cell units | `[-1, 0]`, `[1, 0]`                                                   | Fixed magnet position used by physics                                                           |
| $p_{\text{grid}}$                   | `lattice.pitch` (`src/model/lattice.js:12`)                                       | $[8, 200]$ px                                                            | `48` px (UI: `8`–`200`, step `1`)                                     | Visual grid spacing (does not affect physics)                                                   |
| —                                   | `lattice.snap` (`src/model/lattice.js:12`)                                        | boolean                                                                  | `true`                                                                | Snap new placements to integer cells                                                            |
| $E_{\text{grid}}$                   | `lattice.extent` (`src/model/lattice.js:12`, `src/main.js:35`)                    | `null` or $\mathbb{Z}_{\ge 0}$ (cells)                                   | `8` in `main.js` (`null` in `Lattice`); UI `0`–`256` (`0` = $\infty$) | Half-width of bounded square grid ($\lvert x_i \rvert, \lvert y_i \rvert \le E_{\text{grid}}$)  |
| $d_{\min}$                          | `lattice.minSeparation` (`src/model/lattice.js:17`)                               | $\mathbb{R}_{>0}$ (cell units)                                           | `0.5` (not UI-exposed)                                                | Minimum Euclidean separation between magnets                                                    |
| $\theta_i$                          | `state.theta[i]` / `mg.theta` (`src/model/lattice.js:18`)                         | $\mathbb{R}$ (wrapped to $[-\pi, \pi]$ in `relax`) rad                   | `0.6`, $\pi - 0.6$                                                    | In-plane dipole orientation angle                                                               |
| $\dot{\theta}_i$                    | `state.thetaDot[i]` (`src/model/integrator.js:3`)                                 | $\mathbb{R}$ (rad / time)                                                | `0`                                                                   | Angular velocity of magnet $i$                                                                  |
| $p_i$                               | `p[i]` (`src/model/integrator.js:67`)                                             | $\mathbb{R}$ ($I\dot{\theta}_i$)                                         | `0`                                                                   | Canonical angular momentum of magnet $i$                                                        |
| $k$                                 | `params.k` (`src/main.js:33`, `index.html:96`)                                    | $\mathbb{R}_{>0}$                                                        | `1.0` (UI: `0.1`–`10`, step `0.1`)                                    | Dipole–dipole coupling constant ($\mu_0 / 4\pi$ folded in)                                      |
| $m$                                 | `params.m` (`src/main.js:33`, `index.html:267`)                                   | $\mathbb{R}_{>0}$                                                        | `1.0` (UI: $\ge 0.01$, step `0.1`)                                    | Shared magnetic dipole moment magnitude                                                         |
| $I$                                 | `params.I` (`src/main.js:33`, `index.html:101`)                                   | $\mathbb{R}_{>0}$                                                        | `1.0` (UI: `0.1`–`10`, step `0.1`)                                    | Rotational moment of inertia per disk                                                           |
| $\gamma$                            | `params.gamma` (`src/main.js:33`, `index.html:106`)                               | $\mathbb{R}_{\ge 0}$                                                     | `0.0` (UI: `0`–`2`, step `0.01`)                                      | Linear viscous rotational damping coefficient                                                   |
| $h$                                 | `$('h').value` (`index.html:113`)                                                 | $\mathbb{R}_{>0}$ (time)                                                 | `0.02` (UI: `0.001`–`0.1`, step `0.001`)                              | Integration timestep                                                                            |
| $n_{\text{sub}}$                    | `settings.substeps` (`src/main.js:34`, `index.html:271`)                          | $\mathbb{Z}_{\ge 1}$                                                     | `4` (UI: `1`–`64`, step `1`)                                          | Integrator steps per animation frame                                                            |
| —                                   | `$('integrator').value` (`index.html:123`)                                        | `'verlet'` \| `'variational'`                                            | `'verlet'`                                                            | Time-stepping scheme                                                                            |
| $r_{ij}, \phi_{ij}$                 | `r`, `p.phi` (`src/model/physics.js:24-26`)                                       | $r_{ij} > 0$, $\phi_{ij} \in (-\pi, \pi]$                                | Precomputed                                                           | Separation distance and bond angle $\operatorname{atan2}(y_j - y_i, x_j - x_i)$                 |
| $c_{ij}$                            | `p.coeff` (`src/model/physics.js:27`)                                             | $\mathbb{R}_{>0}$                                                        | $k m^2 / r_{ij}^3$                                                    | Precomputed pairwise interaction prefactor                                                      |
| $U, T, E$                           | `energy()`, `kinetic()` (`src/model/physics.js:42,110`)                           | $\mathbb{R}$                                                             | —                                                                     | Potential, kinetic, and total mechanical energy ($E = T + U$)                                   |
| $L$                                 | `angularMomentum()` (`src/model/physics.js:117`)                                  | $\mathbb{R}$                                                             | —                                                                     | Sum of spin angular momenta $I\sum_i \dot{\theta}_i$                                            |
| $\nabla U, \boldsymbol{\tau}$       | `gradient()`, `torque()` (`src/model/physics.js:58,75`)                           | $\mathbb{R}^N$                                                           | —                                                                     | Potential gradient and generalized torque $\boldsymbol{\tau} = -\nabla U$                       |
| $H, C$                              | `hessian()`, `res.C` (`src/model/physics.js:90`, `src/model/analysis.js:128`)     | $\mathbb{R}^{N\times N}$ (symmetric)                                     | —                                                                     | Analytic Hessian $\partial^2 U/\partial\theta_i\partial\theta_j$ and normalized coupling matrix |
| $\lambda_k, \omega_k, \mathbf{v}_k$ | `values`, `omega`, `modes` (`src/model/analysis.js:118-137`)                      | $\lambda_k \in \mathbb{R}$, $\mathbf{v}_k \in S^{N-1}$                   | —                                                                     | Hessian eigenvalues, signed mode frequencies, unit eigenvectors                                 |
| $M_{\text{starts}}$                 | `opts.starts` / `#sweep-starts` (`src/model/analysis.js:493`, `index.html:155`)   | $\mathbb{Z}_{\ge 1}$                                                     | `200` (UI: `1`–`5000`)                                                | Total starts (structured seeds + random) per sweep                                              |
| $R_{\text{dirs}}$                   | `opts.randomDirs` / `#basin-dirs` (`src/model/analysis.js:681`, `index.html:181`) | $\mathbb{Z}_{\ge 0}$                                                     | `8` (UI: `0`–`200`)                                                   | Random unit rays probed per stable state                                                        |
| $\epsilon_{\text{bis}}$             | `opts.bisectTol` (`src/model/analysis.js:672`)                                    | $\mathbb{R}_{>0}$ (rad)                                                  | `5e-3` (not UI-exposed)                                               | Bisection stopping bracket width                                                                |
| $m_{\text{chk}}$                    | `opts.spotChecks` (`src/model/analysis.js:674`)                                   | $\mathbb{Z}_{\ge 0}$                                                     | `4` (not UI-exposed)                                                  | Monotonicity spot-check probes per ray                                                          |
| $K_b$                               | `opts.barrierSamples` (`src/model/analysis.js:676`)                               | $\mathbb{Z}_{\ge 1}$                                                     | `32` (not UI-exposed)                                                 | Uniform samples along each escaping ray for barrier bound                                       |
| $\epsilon_{\text{match}}$           | `opts.matchTol` (`src/model/analysis.js:469,670`)                                 | $\mathbb{R}_{>0}$ (rad)                                                  | `1e-4` (not UI-exposed)                                               | $L_\infty$ angular equivalence tolerance on $\mathbb{T}^N$                                      |

---

## 3. Mathematical Formulation

### 3.1 State Space and Dipole Geometry

Each magnet $i \in \{0, \dots, N-1\}$ occupies a fixed position $\mathbf{r}_i = (x_i, y_i) \in \mathbb{R}^2$ (measured in dimensionless grid-cell units) and carries an in-plane magnetic dipole moment

$$\boldsymbol{\mu}_i(\theta_i) = m \begin{pmatrix} \cos\theta_i \\ \sin\theta_i \end{pmatrix}.$$

The configuration manifold is the $N$-torus $\mathcal{Q} = \mathbb{T}^N = (S^1)^N$, and the velocity phase space is its tangent bundle $T\mathcal{Q} \cong \mathbb{T}^N \times \mathbb{R}^N$ with coordinates $(\boldsymbol{\theta}, \dot{\boldsymbol{\theta}})$.

For every unordered pair $i < j$, let $\mathbf{d}_{ij} = \mathbf{r}_j - \mathbf{r}_i$, $r_{ij} = \|\mathbf{d}_{ij}\|_2$, $\hat{\mathbf{n}}_{ij} = \mathbf{d}_{ij}/r_{ij} = (\cos\phi_{ij}, \sin\phi_{ij})$ with $\phi_{ij} = \operatorname{atan2}(y_j - y_i, x_j - x_i)$, and define the prefactor $c_{ij} = k m^2 / r_{ij}^3$ (`buildPairs()` in `src/model/physics.js:15-32`).

### 3.2 Potential Energy, Torque, and Analytic Hessian

The classical dipole–dipole interaction energy between coplanar dipoles $i$ and $j$ is

$$U_{ij}(\theta_i, \theta_j) = \frac{k}{r_{ij}^3}\Big[\boldsymbol{\mu}_i \cdot \boldsymbol{\mu}_j - 3(\boldsymbol{\mu}_i \cdot \hat{\mathbf{n}}_{ij})(\boldsymbol{\mu}_j \cdot \hat{\mathbf{n}}_{ij})\Big] = c_{ij}\Big[\cos(\theta_i - \theta_j) - 3\cos(\theta_i - \phi_{ij})\cos(\theta_j - \phi_{ij})\Big].$$

Summing over all distinct pairs gives the total potential energy (`energy()` in `src/model/physics.js:42-51`):

$$U(\boldsymbol{\theta}) = \sum_{0 \le i < j < N} U_{ij}(\theta_i, \theta_j).$$

Differentiating analytically yields the gradient $\nabla U(\boldsymbol{\theta})$ (`gradient()` in `src/model/physics.js:58-72`) and generalized torque $\boldsymbol{\tau} = -\nabla U$ (`torque()` in `src/model/physics.js:75-79`):

$$\frac{\partial U_{ij}}{\partial \theta_i} = c_{ij}\Big[-\sin(\theta_i - \theta_j) + 3\sin(\theta_i - \phi_{ij})\cos(\theta_j - \phi_{ij})\Big],$$

$$\frac{\partial U_{ij}}{\partial \theta_j} = c_{ij}\Big[\phantom{-}\sin(\theta_i - \theta_j) + 3\cos(\theta_i - \phi_{ij})\sin(\theta_j - \phi_{ij})\Big].$$

The symmetric $N \times N$ Hessian $H_{ab}(\boldsymbol{\theta}) = \partial^2 U / \partial \theta_a \partial \theta_b$ (`hessian()` in `src/model/physics.js:90-107`) accumulates per-pair contributions:

$$\frac{\partial^2 U_{ij}}{\partial \theta_i^2} = \frac{\partial^2 U_{ij}}{\partial \theta_j^2} = c_{ij}\Big[-\cos(\theta_i - \theta_j) + 3\cos(\theta_i - \phi_{ij})\cos(\theta_j - \phi_{ij})\Big] = -U_{ij}(\theta_i, \theta_j),$$

$$\frac{\partial^2 U_{ij}}{\partial \theta_i \partial \theta_j} = c_{ij}\Big[\cos(\theta_i - \theta_j) - 3\sin(\theta_i - \phi_{ij})\sin(\theta_j - \phi_{ij})\Big].$$

Note the exact identity $H_{ii}(\boldsymbol{\theta}) = -\sum_{j \ne i} U_{ij}(\theta_i, \theta_j)$, which implies $\operatorname{Tr}(H(\boldsymbol{\theta})) = -2 U(\boldsymbol{\theta})$ for all $\boldsymbol{\theta} \in \mathbb{T}^N$. Consequently, any stationary point with strictly positive-definite Hessian (a local minimum) must have strictly negative potential energy $U(\boldsymbol{\theta}^*) < 0$.

### 3.3 Continuous Equations of Motion and Invariants

With uniform disk moment of inertia $I > 0$, the kinetic energy and Lagrangian are

$$T(\dot{\boldsymbol{\theta}}) = \frac{1}{2} I \sum_{i=0}^{N-1} \dot{\theta}_i^2, \qquad L(\boldsymbol{\theta}, \dot{\boldsymbol{\theta}}) = T(\dot{\boldsymbol{\theta}}) - U(\boldsymbol{\theta}).$$

Including linear viscous damping $-\gamma \dot{\theta}_i$ ($\gamma \ge 0$), the Lagrange–d'Alembert equations of motion are

$$I\ddot{\theta}_i = -\frac{\partial U(\boldsymbol{\theta})}{\partial \theta_i} - \gamma \dot{\theta}_i = \tau_i(\boldsymbol{\theta}) - \gamma \dot{\theta}_i, \qquad i = 0, \dots, N-1.$$

**Energy balance:** Along exact trajectories,

$$\frac{dE}{dt} = \frac{d}{dt}\big(T + U\big) = -\gamma \sum_{i=0}^{N-1} \dot{\theta}_i^2 \le 0.$$

When $\gamma = 0$, the system is autonomous and Hamiltonian with $E = T + U$ conserved identically. When $\gamma > 0$, $E$ is a strict Lyapunov function outside the set of stationary points $\{\nabla U = \mathbf{0}, \dot{\boldsymbol{\theta}} = \mathbf{0}\}$.

**Non-conservation of spin angular momentum:** Although `angularMomentum()` (`src/model/physics.js:117-121`) reports $L = I\sum_i \dot{\theta}_i$, $L$ is **not** a conserved quantity even when $\gamma = 0$. The fixed lattice positions break continuous $SO(2)$ rotational invariance: for a single pair $(i, j)$,

$$\tau_i + \tau_j = -3 c_{ij}\sin(\theta_i + \theta_j - 2\phi_{ij}) \ne 0$$

in general, reflecting angular momentum exchange with the rigid substrate holding the pegs.

### 3.4 Discrete Symmetries and Equivalence Classes

The potential $U(\boldsymbol{\theta})$ is invariant under the finite group $G = G_{\text{pos}} \times \mathbb{Z}_2$ (`src/model/analysis.js:140-247`):

- **Lattice point-group symmetry $G_{\text{pos}} \le D_4$:** Let $\bar{\mathbf{r}} = \frac{1}{N}\sum_i \mathbf{r}_i$ be the centroid of the magnet positions. Every $2 \times 2$ orthogonal matrix $M \in D_4 = \{e, r_{90}, r_{180}, r_{270}, m_x, m_y, m_d, m_{d2}\}$ that maps $\{\mathbf{r}_i - \bar{\mathbf{r}}\}$ onto itself within tolerance $10^{-6}$ induces a permutation $\pi_M \in S_N$ satisfying $\mathbf{r}_{\pi_M(i)} - \bar{\mathbf{r}} = M(\mathbf{r}_i - \bar{\mathbf{r}})$. Its action on orientations rotates/reflects each dipole vector and permutes indices:

    $$(M \cdot \boldsymbol{\theta})_{\pi_M(i)} = \operatorname{atan2}\big((M \hat{\mathbf{u}}_i)_y,\; (M \hat{\mathbf{u}}_i)_x\big), \qquad \hat{\mathbf{u}}_i = (\cos\theta_i, \sin\theta_i)^T.$$

- **Global dipole inversion $\mathbb{Z}_2$:** Because $U_{ij}$ is bilinear in $\boldsymbol{\mu}_i, \boldsymbol{\mu}_j$, flipping all dipoles $\theta_i \mapsto \theta_i + \pi \pmod{2\pi}$ leaves $U$ invariant.

Two configurations $\boldsymbol{\theta}^{(a)}, \boldsymbol{\theta}^{(b)}$ are declared equivalent (`statesEquivalent()`) if there exists $g \in G$ such that

$$\max_{0 \le i < N} \big|\operatorname{wrap}\big((g \cdot \boldsymbol{\theta}^{(a)})_i - \theta^{(b)}_i\big)\big| < \epsilon_{\text{match}} = 10^{-4},$$

where $\operatorname{wrap}(\alpha) = \operatorname{atan2}(\sin\alpha, \cos\alpha) \in (-\pi, \pi]$. By the orbit–stabilizer theorem, the degeneracy (number of distinct configurations in $\mathbb{T}^N$ representing the same catalog entry) is $|\operatorname{Orb}(\boldsymbol{\theta}^*)| = |G| / |\operatorname{Stab}(\boldsymbol{\theta}^*)|$ (`src/model/analysis.js:572-587`).

### 3.5 Linearization, Normal Modes, and Coupling Matrix

Expanding around a configuration $\boldsymbol{\theta}^*$ with small displacement $\delta\boldsymbol{\theta}$ (for $\gamma = 0$) gives $I\,\delta\ddot{\boldsymbol{\theta}} = -H(\boldsymbol{\theta}^*)\delta\boldsymbol{\theta}$. Substituting $\delta\boldsymbol{\theta}(t) = \mathbf{v} e^{i\omega t}$ yields the symmetric eigenproblem (`analyze()` in `src/model/analysis.js:115-138`):

$$H(\boldsymbol{\theta}^*)\mathbf{v}_k = \lambda_k \mathbf{v}_k, \qquad \omega_k^2 = \frac{\lambda_k}{I}, \qquad \lambda_0 \le \lambda_1 \le \dots \le \lambda_{N-1}.$$

To encode stability in a single real scalar, the lab defines the signed frequency

$$\omega_k = \begin{cases} +\sqrt{\lambda_k / I}, & \lambda_k \ge 0, \\ -\sqrt{-\lambda_k / I}, & \lambda_k < 0, \end{cases}$$

where $\omega_k < 0$ flags an unstable (hyperbolic) mode with exponential growth rate $|\omega_k|$. The normalized coupling matrix is defined as

$$C_{ij} = \begin{cases} \dfrac{H_{ij}}{\sqrt{|H_{ii} H_{jj}|}}, & \sqrt{|H_{ii} H_{jj}|} > 10^{-30}, \\ 0, & \text{otherwise.} \end{cases}$$

### 3.6 Observables and Basin-of-Attraction Metrics

For any configuration $\boldsymbol{\theta}$ at positions $\{\mathbf{r}_i\}$ with centroid $\bar{\mathbf{r}}$, `describeState()` (`src/model/analysis.js:252-297`) computes three order parameters:

- **Net magnetization (ferromagnetic order):**
  $$M_{\text{net}} = \frac{1}{N} \left\|\sum_{i=0}^{N-1} \begin{pmatrix}\cos\theta_i \\ \sin\theta_i\end{pmatrix}\right\|_2 \in [0, 1].$$
- **Normalized circulation (vorticity):**
  $$\Gamma = \frac{\sum_{i=0}^{N-1} \big[(x_i - \bar{x})\sin\theta_i - (y_i - \bar{y})\cos\theta_i\big]}{\sum_{i=0}^{N-1} \|\mathbf{r}_i - \bar{\mathbf{r}}\|_2} \in [-1, 1]$$
  (or $0$ if the denominator is $0$).
- **Checkerboard staggered magnetization (antiferromagnetic order, integer grids only):**
  $$M_{\text{stag}} = \frac{1}{N} \left\|\sum_{i=0}^{N-1} (-1)^{x_i + y_i} \begin{pmatrix}\cos\theta_i \\ \sin\theta_i\end{pmatrix}\right\|_2 \in [0, 1].$$

For each stable catalog entry $\boldsymbol{\theta}^*$ (`saddle === false`), two independent basin-volume estimators are computed:

1. **Monte Carlo basin share** (`basinFraction()`, `src/model/analysis.js:651-655`): From $N_{\text{rand}}$ uniformly random starts on $[-\pi, \pi)^N$ (excluding structured seeds), with $h_{\text{rand}}$ converging to the equivalence class of $\boldsymbol{\theta}^*$:
   $$\hat{p} = \frac{h_{\text{rand}}}{N_{\text{rand}}}, \qquad \operatorname{SE}(\hat{p}) = \sqrt{\frac{\hat{p}(1 - \hat{p})}{N_{\text{rand}}}}.$$
1. **Star-shaped radial ball-volume fraction** (`ballVolumeFraction()`, `src/model/analysis.js:342-351`): Given escape radii $\{\delta_r\}_{r=1}^R$ measured along $R$ i.i.d. unit directions $\mathbf{u}_r \sim \operatorname{Unif}(S^{N-1})$, assuming the basin is star-shaped around $\boldsymbol{\theta}^*$, the volume in $\mathbb{R}^N$ is $V = V_N(1)\,\mathbb{E}[\delta(\mathbf{u})^N]$ where $V_N(1) = \pi^{N/2}/\Gamma(N/2 + 1)$. Dividing by $\operatorname{Vol}(\mathbb{T}^N) = (2\pi)^N$ and evaluating in log-space via the Lanczos approximation to $\ln\Gamma$ (`lnGamma()`, lines 321–333) gives
   $$f_{\text{ball}} = \min\!\left(1,\; \frac{\pi^{N/2}}{\Gamma(N/2 + 1)\,(2\pi)^N} \cdot \frac{1}{R}\sum_{r=1}^{R} \delta_r^N\right).$$

For each escaping ray $\boldsymbol{\theta}(s) = \boldsymbol{\theta}^* + s\,\mathbf{d}$ with escape amplitude $\delta$, the **ray barrier upper bound** (`_barrier()`, lines 812–819) is

$$\Delta U_{\text{ray}} = \max_{s \in \{1, \dots, K_b\}} U\!\left(\boldsymbol{\theta}^* + \frac{s\,\delta}{K_b}\mathbf{d}\right) - U(\boldsymbol{\theta}^*).$$

---

## 4. Algorithmic Specification

### 4.1 Velocity-Verlet Integrator (`verletStep`, `src/model/integrator.js:19-43`)

For $\gamma = 0$ this is the standard second-order symplectic Störmer–Verlet method; for $\gamma > 0$ damping is treated semi-implicitly in the velocity update:

```text
function verletStep(theta, thetaDot, pairs, params, h):
    tau0 = torque(theta, pairs, N)
    a0[i] = (tau0[i] - gamma * thetaDot[i]) / I
    thetaNew[i] = theta[i] + thetaDot[i] * h + 0.5 * a0[i] * h^2
    tau1 = torque(thetaNew, pairs, N)
    denom = 1 + (h * gamma) / (2 * I)
    thetaDotNew[i] = (thetaDot[i] + 0.5 * h * a0[i] + (h / (2 * I)) * tau1[i]) / denom
    return { theta: thetaNew, thetaDot: thetaDotNew }
```

### 4.2 Implicit-Midpoint Variational Integrator (`variationalStep`, `src/model/integrator.js:60-108`)

Derived from the midpoint discrete Lagrangian

$$L_d(\mathbf{q}_k, \mathbf{q}_{k+1}) = h\left[\frac{I}{2}\left\|\frac{\mathbf{q}_{k+1} - \mathbf{q}_k}{h}\right\|_2^2 - U\!\left(\frac{\mathbf{q}_k + \mathbf{q}_{k+1}}{2}\right)\right]$$

with discrete Lagrange–d'Alembert damping forces $\mathbf{F}_d^- = \mathbf{F}_d^+ = -\frac{\gamma}{2}(\mathbf{q}_{k+1} - \mathbf{q}_k)$. The position–momentum Legendre transforms are

$$\mathbf{p}_k = \left(\frac{I}{h} + \frac{\gamma}{2}\right)(\mathbf{q}_{k+1} - \mathbf{q}_k) + \frac{h}{2}\nabla U(\mathbf{q}_{\text{mid}}),$$

$$\mathbf{p}_{k+1} = \left(\frac{I}{h} - \frac{\gamma}{2}\right)(\mathbf{q}_{k+1} - \mathbf{q}_k) - \frac{h}{2}\nabla U(\mathbf{q}_{\text{mid}}),$$

where $\mathbf{q}_{\text{mid}} = \frac{1}{2}(\mathbf{q}_k + \mathbf{q}_{k+1})$ and $\mathbf{p}_k = I\dot{\boldsymbol{\theta}}_k$.

```text
function variationalStep(q, thetaDot, pairs, params, h, maxIter=30, tol=1e-12):
    p = I * thetaDot
    a = I / h + 0.5 * gamma
    q1 = q + thetaDot * h                       // explicit predictor
    for iter = 0 .. maxIter - 1:
        qmid = 0.5 * (q + q1)
        gU = gradient(qmid, pairs, N)
        F = a * (q1 - q) + 0.5 * h * gU - p
        if ||F||_2 < tol: break
        H = hessian(qmid, pairs, N)
        J = a * Identity_N + (h / 4) * H        // analytic Jacobian dF/dq1
        dq = luSolve(J, -F)
        q1 = q1 + dq
    qmid = 0.5 * (q + q1)
    gU = gradient(qmid, pairs, N)
    b = I / h - 0.5 * gamma
    thetaDotNew = (b * (q1 - q) - 0.5 * h * gU) / I
    return { theta: q1, thetaDot: thetaDotNew }
```

### 4.3 Hybrid Equilibrium Relaxation (`relax`, `src/model/analysis.js:18-107`)

Combines Armijo-backtracking gradient descent (to enter a basin reliably) with guarded Newton steps (to achieve quadratic convergence past the $\sim 10^{-8}$ floating-point floor of pure energy-difference line searches):

```text
function relax(theta0, pairs, N, maxIter=2000, tol=1e-9, newtonIter=25, coarseTol=1e-4):
    theta = copy(theta0)
    // Phase 1: Coarse Armijo gradient descent (initial alpha = 0.1, c1 = 1e-4, backtrack 0.5, grow 1.5)
    descend(theta, pairs, N, maxIter, max(coarseTol, tol))

    // Phase 2: Guarded Newton polish
    for it = 0 .. newtonIter - 1 while ||grad U(theta)||_2 > tol:
        g = gradient(theta, pairs, N)
        H = hessian(theta, pairs, N)
        d = luSolve(H, -g)                      // break if H is singular
        if g · d >= 0: break                    // reject non-descent (indefinite H / saddle)
        trial = theta + d
        if ||grad U(trial)||_2 >= ||g||_2 or U(trial) > U(theta) + 1e-12 * max(1, |U(theta)|):
            break
        theta = trial

    // Phase 3: Fine gradient-descent fallback
    if ||grad U(theta)||_2 > tol:
        descend(theta, pairs, N, maxIter, tol)

    wrap each theta[i] into [-pi, pi] via atan2(sin, cos)
    return { theta, iterations, gradNorm }
```

### 4.4 Dense Linear Algebra (`src/math/linalg.js`)

- **`luSolve(A, b)`** (lines 28–71): Gaussian elimination with partial pivoting and back substitution on `Float64Array` rows; throws `'luSolve: singular matrix'` if a pivot column has max magnitude `0`.
- **`jacobiEigen(A, maxSweeps=100, tol=1e-14)`** (lines 92–152): Cyclic Jacobi rotation method for real symmetric matrices. Stops when $\sum_{i<j} A_{ij}^2 < 10^{-14}$ or after 100 sweeps. Uses $\phi = \frac{1}{2}\operatorname{atan2}(2A_{pq}, A_{qq} - A_{pp})$, applies similarity rotations to $A$ and accumulates eigenvectors in $V$, then sorts eigenpairs in ascending order of eigenvalue.

### 4.5 Symmetry-Reduced Landscape Sweep (`MinimaSweep`, `src/model/analysis.js:464-609`)

1. Precompute $G_{\text{pos}} = \text{latticeSymmetries}(\{\mathbf{r}_i\})$.
1. Queue initial seeds:
    - If `opts.seeds` is supplied (warm-start from basin boundary landings), jitter each seed by $\pm 5 \times 10^{-3}$ rad.
    - Else if starting a fresh catalog, queue 7 structured seeds: 4 uniform ferromagnetic angles ($0, \pi/2, \pi/4, -\pi/4$), checkerboard antiferromagnetic, alternating rows, and alternating columns, each jittered by $\pm 5 \times 10^{-3}$ rad.
    - Remaining starts up to `total` are drawn uniformly from $[-\pi, \pi)^N$ (`isRandom = true`).
1. For each start (`runOne()`): call `relax(theta0, pairs, N, {maxIter: 800, tol: 1e-8})`.
    - If $\|\nabla U\|_2 \ge 10^{-6}$, increment `unconverged` and discard.
    - Otherwise call `addState(r.theta)`: if equivalent under $G_{\text{pos}} \times \mathbb{Z}_2$ (`matchTol = 1e-4`) to an existing catalog entry, increment `hits` (and `randomHits` if `isRandom`). Else compute `lambdaMin = jacobiEigen(H).values[0]`, tag `saddle = (lambdaMin < -1e-7)` and `soft = (!saddle && lambdaMin < 1e-6)`, compute `stabilizer`, `orbit`, and `describeState()`, insert into `catalog`, and `_reindex()` (sort by ascending energy, reassign IDs $1 \dots |\mathcal{C}|$, and remap any existing basin targets).
1. `runFor(budgetMs)` executes `runOne()` in time-sliced chunks (25 ms per animation frame in `src/main.js:1280`).

### 4.6 Basin Bisection, Monotonicity Checks & Warm-Start Relinking (`BasinAnalysis`, `src/model/analysis.js:657-921`)

For every non-saddle catalog entry $\boldsymbol{\theta}^*$:

1. **Task generation:** Queue $2N$ single-core rays ($\pm\mathbf{e}_i$, $\delta_{\max} = \pi$), $2N$ normal-mode rays ($\pm\mathbf{v}_k$, $\delta_{\max} = \pi\sqrt{N}$), and $R_{\text{dirs}}$ random unit directions $\mathbf{u}_r \sim \operatorname{Unif}(S^{N-1})$ via Box–Muller Gaussian normalization (`_randomDirection()`, $\delta_{\max} = \pi\sqrt{N}$).
1. **Bisection (`phase = 'bisect'`):**
    - First probe at $\delta = \delta_{\max}$: relax $\boldsymbol{\theta}^* + \delta\mathbf{d}$. A probe **stays** iff it converges ($\|\nabla U\|_2 < 10^{-6}$) and satisfies $\max_i |\operatorname{wrap}(\theta_i - \theta^*_i)| < 10^{-4}$ (exact identity, _not_ symmetry equivalence, so escaping to a flipped image counts as an escape).
    - If the probe at $\delta_{\max}$ stays, skip bisection and proceed to monotonicity checks.
    - Otherwise maintain bracket $[\text{lo}, \text{hi}]$ with $\text{lo}$ staying and $\text{hi}$ escaping, bisecting until $\text{hi} - \text{lo} \le \epsilon_{\text{bis}} = 5 \times 10^{-3}$.
1. **Monotonicity spot-checks (`phase = 'check'`):** Sample $m_{\text{chk}} = 4$ extra amplitudes (split equally below `lo` expecting stay, and above `hi` expecting escape; or $m_{\text{chk}}$ interior points if never escaped). Any disagreement sets `monotone = false`; any earlier escape updates `minEscape` and its target/landing.
1. **Target classification & barrier:**
    - Escaping relaxed states are matched against `catalog` modulo $G_{\text{pos}} \times \mathbb{Z}_2$ (`target = id > 0`).
    - Unmatched converged landings have their Hessian evaluated: `target = -1` if $\lambda_{\min} < -10^{-7}$ (saddle), else `target = 0` (uncatalogued minimum). Saddle/unconverged targets are replaced by `altTarget` (the first catalogued target seen further along the ray) if one exists.
    - Compute $\Delta U_{\text{ray}}$ via `_barrier(task, radius)` with $K_b = 32$ samples.
    - Collect uncatalogued landings (`target <= 0`) into `this.seeds`.
1. **Warm-start & relink (`src/main.js:793-807, 1302-1305`):** When `BasinAnalysis` finishes with non-empty `seeds`, `startWarmSweep(job.seeds)` relaxes those boundary landings into `catalog`, and `finishSweep()` calls `relinkBasinTargets()` to resolve `target === 0` records to their newly assigned catalog IDs.

---

## 5. Complexity & Numerical Properties

### 5.1 Time and Space Complexity

Let $N$ be the magnet count, $P = N(N-1)/2 = \Theta(N^2)$ the pair count, $K_{\text{Newt}}$ the Newton iteration count in `variationalStep` (bounded by 30, typically 2–5), $S_{\text{Jac}}$ the Jacobi sweep count (bounded by 100, typically 5–15), and $|\mathcal{C}|$ the catalog size.

| Operation                           | Function                       | Time Complexity                                                                                                                                           | Space Complexity                                              |
| :---------------------------------- | :----------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------ |
| Pair precomputation                 | `buildPairs`                   | $\mathcal{O}(N^2)$                                                                                                                                        | $\mathcal{O}(N^2)$                                            |
| Energy / Gradient / Torque          | `energy`, `gradient`, `torque` | $\mathcal{O}(N^2)$                                                                                                                                        | $\mathcal{O}(N)$                                              |
| Analytic Hessian                    | `hessian`                      | $\mathcal{O}(N^2)$                                                                                                                                        | $\mathcal{O}(N^2)$                                            |
| Verlet step                         | `verletStep`                   | $\mathcal{O}(N^2)$                                                                                                                                        | $\mathcal{O}(N)$                                              |
| Variational step                    | `variationalStep`              | $\mathcal{O}(K_{\text{Newt}}(N^2 + N^3))$                                                                                                                 | $\mathcal{O}(N^2)$                                            |
| Simulation frame (`substeps` $= s$) | `loop`                         | $\mathcal{O}(s \cdot T_{\text{step}})$                                                                                                                    | $\mathcal{O}(N^2)$                                            |
| Normal-mode analysis                | `analyze` (`jacobiEigen`)      | $\mathcal{O}(S_{\text{Jac}} N^3)$                                                                                                                         | $\mathcal{O}(N^2)$                                            |
| Single relaxation                   | `relax`                        | $\mathcal{O}(I_{\text{GD}} N^2 + I_{\text{Newt}} N^3)$                                                                                                    | $\mathcal{O}(N^2)$                                            |
| Minima sweep ($M$ starts)           | `MinimaSweep`                  | $\mathcal{O}(M (T_{\text{relax}} + \lvert\mathcal{C}\rvert \cdot \lvert G\rvert \cdot N))$                                                                | $\mathcal{O}(N^2 + \lvert\mathcal{C}\rvert N)$                |
| Basin analysis (all states)         | `BasinAnalysis`                | $\mathcal{O}(\lvert\mathcal{C}\rvert (4N + R_{\text{dirs}}) (\lceil\log_2(\delta_{\max}/\epsilon_{\text{bis}})\rceil + m_{\text{chk}}) T_{\text{relax}})$ | $\mathcal{O}(\lvert\mathcal{C}\rvert(4N + R_{\text{dirs}})N)$ |

Because `variationalStep`, `relax`, and `jacobiEigen` perform dense $\mathcal{O}(N^3)$ linear algebra, interactive browser performance is comfortable up to $N \approx 25\text{--}50$ for dynamics and $N \approx 16\text{--}25$ for full basin mapping; larger $N$ benefits from headless batch execution.

### 5.2 Numerical Stability & Step-Size Bounds

- **Velocity-Verlet ($\gamma = 0$):** Linearly stable for $h\,\omega_{\max} < 2$, where $\omega_{\max} = \sqrt{\lambda_{\max}(H)/I}$. For a unit-spaced 2D square lattice, $\lambda_{\max} \sim \mathcal{O}(k m^2)$, so the default $h = 0.02$ at $k = m = I = 1$ is well inside the stability window. For stiff regimes (large $k, m$, small $I$, or non-snapped magnets with $r_{ij} \to d_{\min} = 0.5$, where $c_{ij}$ grows by $8\times$), $h$ must be reduced proportionally to $1/\omega_{\max}$.
- **Implicit-Midpoint Variational (`variationalStep`):** A-stable for linear systems, so it has no linear stability ceiling on $h$, but the Newton solve requires $J = (I/h + \gamma/2)I_N + \frac{h}{4}H(\mathbf{q}_{\text{mid}})$ to remain nonsingular and the explicit predictor $\mathbf{q}_k + h\dot{\boldsymbol{\theta}}_k$ to lie within the Newton basin of attraction. If `maxIter = 30` is reached without reaching `tol = 1e-12`, the loop exits silently without throwing or warning.
- **Energy conservation:** Both integrators are second-order ($\mathcal{O}(h^2)$) and symplectic when $\gamma = 0$, exhibiting bounded, non-secular energy oscillations (verified over $2 \times 10^4$ steps in `test/integrator.test.js:34-48`). When $\gamma > 0$, both monotonically dissipate $E$ in tested regimes (`test/integrator.test.js:54-71`).

### 5.3 Precision and Determinism

- **Floating-point precision:** All physics, linear algebra, and state arrays use IEEE-754 double precision (`Float64Array` and JS `number`).
- **Randomness:** `MinimaSweep` (`src/model/analysis.js:471`) and `BasinAnalysis` (`src/model/analysis.js:677`) accept an injectable `opts.random` PRNG function, defaulting to `Math.random` (unseeded). The interactive UI (`src/main.js`) does not expose or pass a seed, so UI sweeps and random basin rays are non-deterministic; the test suite (`test/analysis.test.js:25-31`) already demonstrates deterministic seeding via an injected LCG.
- **Deterministic dynamics:** Given fixed initial $(\boldsymbol{\theta}_0, \dot{\boldsymbol{\theta}}_0)$ and parameters, `verletStep` and `variationalStep` are completely deterministic, and `doStep()` uses the fixed UI timestep `h` rather than wall-clock frame deltas.

---

## 6. Implementation Notes & Discrepancies

The following discrepancies and subtle edge cases exist between the specification prose (`README.md`, `idea.md`, `notes.md`) and the implemented code:

1. **Symplectic energy conservation wording (`idea.md` §3.1 vs. `src/model/integrator.js`):** `idea.md` states that the variational integrator conserves energy "to machine precision over long runs." In fact, symplectic integrators conserve a modified Hamiltonian $\tilde{H} = E + \mathcal{O}(h^2)$, producing bounded, non-secular $\mathcal{O}(h^2)$ oscillations in $E$ rather than machine-precision conservation. `integrator.js:58` and `test/integrator.test.js` reflect the true $\mathcal{O}(h^2)$ behavior.
1. **Normalized coupling matrix sign handling (`idea.md` §4.3 vs. `src/model/analysis.js:132`):** `idea.md` defines $C_{ij} = H_{ij}/\sqrt{H_{ii}H_{jj}}$, which becomes imaginary at unstable states where $H_{ii} < 0$. The code correctly uses $\sqrt{|H_{ii}H_{jj}|}$ with a $10^{-30}$ zero guard.
1. **Architecture & feature drift (`idea.md` §6–§7 vs. `src/`):**
    - `idea.md` lists `src/ui/controls.js`, which was never created (UI wiring lives in `src/main.js`).
    - `src/ui/graph.js` and the entire landscape/basin subsystem (`MinimaSweep`, `BasinAnalysis`, `transitionGraph`, `relinkBasinTargets`, `ballVolumeFraction`) are major additions beyond `idea.md`.
    - `idea.md` §6 shows default `pitch: 20` and omits `grid.extent` and `catalog`; actual defaults are `pitch = 48`, `extent = 8` (in `main.js`), and `serialize.js` supports both `grid.extent` and optional embedded `catalog`.
    - `README.md` lines 6 and 99 reference a separate "technical README" / "main `README.md`", though `README.md` is the only README in the experiment directory (`idea.md` holds the technical spec).
1. **Saddle / instability threshold mismatch:** `MinimaSweep.addState()` and `BasinAnalysis._probe()` classify a state as a saddle when $\lambda_{\min} < -10^{-7}$ (`analysis.js:570, 797`) and soft when $\lambda_{\min} < 10^{-6}$ (`analysis.js:582`), whereas the normal-mode UI flags unstable modes when $\lambda_k < -10^{-9}$ (`src/main.js:645, 678`).
1. **Exact identity vs. symmetry equivalence in basin escape (`analysis.js:784`):** `BasinAnalysis._probe()` defines "stays in basin" using exact coordinate proximity `maxAngleDiff(r.theta, entry.theta) < matchTol` rather than `statesEquivalent()`. Consequently, perturbations that flip a configuration onto a symmetry-equivalent copy of itself (e.g., $\boldsymbol{\theta}^* \to \boldsymbol{\theta}^* + \pi$) are recorded as escapes producing self-loops `id -> id` in `transitionGraph`.
1. **Point-group symmetry limited to $D_4$ (`analysis.js:155-164`):** `latticeSymmetries()` only tests the 8 elements of $D_4$. Non-square geometries placed with `snap = false` (e.g., triangular, kagome, or hexagonal rings) will not have their 3-fold or 6-fold symmetries factored out.
1. **Ray barrier bound vs. UI label (`analysis.js:812`, `src/main.js:1053`):** `_barrier()` computes the maximum energy along a straight line segment in $\mathbb{T}^N$, which is an _upper bound_ on the true minimum-energy path (MEP) saddle barrier (as noted in `notes.md`). However, the state-detail UI (`src/main.js:1053`) displays `(ΔU ≥ ...)` for the minimum ray barrier across outgoing rays, which can be misread as a lower bound on the true saddle height.
1. **Silent Newton non-convergence (`integrator.js:75-97`):** `variationalStep()` does not report or fall back if Newton fails to converge within `maxIter = 30` iterations.
1. **Purely visual normal-mode animation (`src/main.js:1254, 1276`):** Mode preview animates $\boldsymbol{\theta}_{\text{vis}} = \boldsymbol{\theta}^* + 0.6\sin(\varphi)\mathbf{v}_k$ with a constant $\Delta\varphi = 0.08$ rad/frame regardless of $\omega_k$ or whether the mode is unstable.
