# Magnet Lattice — Prior and Related Work

## 1. Executive Positioning

The **Magnet Lattice** lab sits at the intersection of four well-developed research areas: (i) **classical 2D dipolar spin lattices** (specifically planar $XY$-like rotors with long-range anisotropic $r^{-3}$ dipole–dipole coupling, closely related to artificial spin ice and magnetic thin films), (ii) **macroscopic magneto-mechanical metamaterials** (arrays of rotating or oscillating permanent magnets exhibiting nonlinear normal modes and localized excitations), (iii) **geometric numerical integration** (symplectic Störmer–Verlet and discrete Lagrange–d'Alembert variational integrators), and (iv) **potential energy landscape (PEL) & basin-stability analysis** (symmetry-reduced catalogues of local minima, Monte Carlo basin volumes, escape-radius probing, and inter-basin transition graphs). Its closest scientific relatives are classical dipolar $XY$ models on finite 2D lattices, artificial spin ice simulators (`flatspin`), atomistic spin-landscape frameworks (`Spirit`), and nonlinear basin-stability diagnostics introduced for multistable dynamical systems.

---

## 2. Foundational Literature

### 2.1 Classical Dipolar Lattices & Frustration

- **Luttinger & Tisza (1946)**, _"Theory of Dipole Interaction in Crystals"_, _Physical Review_ **70**, 954–1000 (Erratum: _Phys. Rev._ **72**, 257).
    - _Core result:_ Introduced the Luttinger–Tisza method, casting the classical dipolar energy of infinite Bravais lattices as a quadratic form over "basic arrays" to solve for ground states on simple cubic, bcc, and fcc lattices.
    - _Connection to this lab:_ Establishes the classical dipole–dipole Hamiltonian $U = \sum_{i<j} r_{ij}^{-3}[\boldsymbol{\mu}_i\cdot\boldsymbol{\mu}_j - 3(\boldsymbol{\mu}_i\cdot\hat{\mathbf{n}}_{ij})(\boldsymbol{\mu}_j\cdot\hat{\mathbf{n}}_{ij})]$ implemented in `src/model/physics.js`, while leaving open finite-cluster boundary effects and excited metastable basins.

- **Belobrov, Gekht & Ignatchenko (1983)**, _"Ground state in systems with dipole interaction"_, _Sov. Phys. JETP_ **57**(3), 636–642 (_Zh. Eksp. Teor. Fiz._ **84**, 1097–1108).
    - _Core result:_ Proved that classical dipoles on regular lattices possess a continuously degenerate four-sublattice ground-state manifold (supporting microvortex structures) and analyzed how finite cluster boundaries lift or reshape these degeneracies.
    - _Connection to this lab:_ Explains why small square clusters in `magnet-lattice` (such as $2\times 2$ and $4\times 4$ arrays) exhibit vortex states (detected via `circulation` in `describeState()`), near-zero soft Hessian modes (`soft: lambdaMin < 1e-6`), and sensitivity to open boundary geometry.

- **Prakash & Henley (1990)**, _"Ordering due to disorder in dipolar magnets on two-dimensional lattices"_, _Physical Review B_ **42**(10), 6574–6585, DOI: `10.1103/PhysRevB.42.6574`.
    - _Core result:_ Analyzed 2D planar dipolar magnets on square and honeycomb lattices, demonstrating continuous accidental ground-state degeneracy (the Belobrov–Gekht–Ignatchenko microvortex manifold on the square lattice) and showing how thermal/quantum fluctuations or dilution lift the degeneracy via "order by disorder."
    - _Connection to this lab:_ Directly governs the $N \to \infty$ square-lattice limit of `magnet-lattice`. In finite open clusters, boundary terms break the continuous $O(2)$-like sublattice degeneracy into discrete minima separated by low-curvature valleys, which `MinimaSweep` and `BasinAnalysis` can directly quantify.

- **De'Bell, MacIsaac & Whitehead (2000)**, _"Dipolar effects in magnetic thin films and quasi-two-dimensional systems"_, _Reviews of Modern Physics_ **72**(1), 225–257, DOI: `10.1103/RevModPhys.72.225`.
    - _Core result:_ Comprehensive review of ordering, domain formation, and phase transitions in quasi-2D dipolar systems, detailing how long-range $r^{-3}$ interactions compete with geometry and short-range couplings.
    - _Connection to this lab:_ Contextualizes the ferromagnetic, checkerboard antiferromagnetic, striped, and vortex states automatically tagged by `describeState()` in `src/model/analysis.js`.

### 2.2 Geometric Integration & Variational Mechanics

- **Marsden & West (2001)**, _"Discrete mechanics and variational integrators"_, _Acta Numerica_ **10**, 357–514, DOI: `10.1017/S096249290100006X`.
    - _Core result:_ Unified framework for deriving symplectic integrators from a discrete Lagrangian $L_d(q_k, q_{k+1})$ via discrete Hamilton's principle, including discrete Lagrange–d'Alembert forcing $F_d^\pm$ for dissipative systems.
    - _Connection to this lab:_ `variationalStep()` in `src/model/integrator.js` is a direct implementation of the midpoint discrete Lagrangian with Lagrange–d'Alembert viscous damping forces $F_d^\pm = -\frac{\gamma}{2}(q_{k+1} - q_k)$.

- **Hairer, Lubich & Wanner (2006)**, _Geometric Numerical Integration: Structure-Preserving Algorithms for Ordinary Differential Equations_ (2nd ed.), Springer, ISBN `978-3-540-30666-5`.
    - _Core result:_ Rigorous backward error analysis showing that symplectic integrators (including Störmer–Verlet and implicit midpoint) preserve a modified Hamiltonian $\tilde{H} = H + \mathcal{O}(h^2)$ over exponentially long times, yielding bounded non-secular energy error.
    - _Connection to this lab:_ Explains the $\mathcal{O}(h^2)$ non-secular energy oscillation tested in `test/integrator.test.js` and corrects the informal claim in `idea.md` §3.1 about machine-precision energy conservation.

### 2.3 Potential Energy Landscapes, Saddle Searches & Basin Stability

- **Becker & Karplus (1997)**, _"The topology of multidimensional potential energy surfaces: Theory and application to peptide structure and kinetics"_, _Journal of Chemical Physics_ **106**, 1495–1517, DOI: `10.1063/1.473299`, and **Wales (2003)**, _Energy Landscapes: Applications to Clusters, Biomolecules and Glasses_, Cambridge University Press, ISBN `978-0-521-81415-7`.
    - _Core result:_ Established basin-to-basin kinetics, disconnectivity graphs, and symmetry-reduced stationary-point catalogues as the standard representation of high-dimensional energy landscapes.
    - _Connection to this lab:_ `MinimaSweep` and `transitionGraph()` (`src/model/analysis.js`, `src/ui/graph.js`) build a lightweight browser-native analogue of a PEL database and transition network.

- **Henkelman, Uberuaga & Jónsson (2000)**, _"A climbing image nudged elastic band method for finding saddle points and minimum energy paths"_, _Journal of Chemical Physics_ **113**(22), 9901–9904, DOI: `10.1063/1.1329672`.
    - _Core result:_ Introduced CI-NEB to converge a chain of states rigorously onto the exact index-1 saddle point (transition state) and minimum energy path (MEP) between two minima.
    - _Connection to this lab:_ Highlights the exact methodological gap noted in `notes.md`: `BasinAnalysis._barrier()` currently measures only the straight-ray energy maximum (an upper bound on the MEP barrier) rather than a true CI-NEB or dimer saddle height.

---

## 3. Closely Related Models & Recent Work

- **Nisoli, Moessner & Schiffer (2013)**, _"Colloquium: Artificial spin ice: Designing and imaging magnetic frustration"_, _Reviews of Modern Physics_ **85**, 1473–1490, DOI: `10.1103/RevModPhys.85.1473` (arXiv:1306.0825).
    - _Overlap & difference:_ Artificial spin ice (ASI) studies lithographic 2D arrays of elongated single-domain nanomagnets coupled by dipole–dipole interactions. Whereas ASI elements are typically Ising-like (binary $\theta_i \in \{\alpha_i, \alpha_i + \pi\}$ with high shape-anisotropy barriers), `magnet-lattice` models isotropic planar rotors ($\theta_i \in S^1$) with continuous inertial dynamics $I\ddot{\theta}_i = \tau_i - \gamma\dot{\theta}_i$.

- **Schönke, Schneider & Rehberg (2015)**, _"Infinite geometric frustration in a cubic dipole cluster"_, _Physical Review B_ **91**, 020410, DOI: `10.1103/PhysRevB.91.020410`.
    - _Overlap & difference:_ Investigated equilibrium orientations of finite clusters of freely rotating macroscopic magnetic spheres/dipoles, finding continuous ground-state manifolds in 3D cubic clusters. `magnet-lattice` restricts dipoles to 2D coplanar rotations on arbitrary planar geometries, enabling systematic exploration of how cluster shape and defects create or destroy soft modes and multistable basins.

- **Molerón, Chong, Martínez, Porter, Kevrekidis & Daraio (2019)**, _"Nonlinear excitations in magnetic lattices with long-range interactions"_, _New Journal of Physics_ **21**, 063032.
    - _Overlap & difference:_ Demonstrated experimentally and numerically that long-range $r^{-3}$ dipole coupling in 1D repelling-magnet chains induces exponential-to-algebraic crossovers in discrete breather tails. `magnet-lattice` studies rotational rather than translational DOFs in 2D, offering a complementary platform for rotational nonlinear modes and breathers.

- **Menck, Heitzig, Marwan & Kurths (2013)**, _"How basin stability complements the linear-stability paradigm"_, _Nature Physics_ **9**(2), 89–92, DOI: `10.1038/nphys2516`.
    - _Overlap & difference:_ Defined _basin stability_ as the fraction of random perturbations returning to an attractor, demonstrating that local eigenvalues ($\lambda_{\min}$) frequently fail to predict global resilience to finite shocks. `magnet-lattice` directly implements this paradigm via `basinFraction()` alongside linear normal-mode analysis (`analyze()`) and directional escape-radius bisection (`BasinAnalysis`).

- **Asenjo, Paillusson & Frenkel (2014)**, _"Numerical Calculation of Granular Entropy"_, _Physical Review Letters_ **112**, 098002 (arXiv:1312.0907).
    - _Overlap & difference:_ Computed absolute basin hyper-volumes in high-dimensional configuration spaces via Monte Carlo integration to evaluate configurational entropy. `magnet-lattice`'s `ballVolumeFraction()` provides a fast star-shaped radial approximation $V_N(1)\langle \delta^N\rangle/(2\pi)^N$ independent of random-start hit counts, creating a direct opportunity to test when star-shaped volume estimates agree with or diverge from unbiased Monte Carlo shares.

---

## 4. Comparable Software, Benchmarks & Interactive Labs

- **MuMax3** (Vansteenkiste et al., _AIP Advances_ **4**, 107133, 2014): Open-source GPU-accelerated finite-difference micromagnetic solver for continuum Landau–Lifshitz–Gilbert (LLG) dynamics. Far more detailed for nanoscale thin films, but models continuum magnetization fields (first-order precessional LLG) rather than macroscopic second-order inertial disk rotors, and lacks built-in basin-bisection / transition-graph tooling.
- **Spirit** (Müller et al., _Phys. Rev. B_ **99**, 224414, 2019): Cross-platform C++/Python/WebGL atomistic spin simulation framework supporting LLG dynamics, geodesic nudged elastic band (GNEB) saddle searches, and harmonic transition state theory. Supports headless CLI and GPU acceleration, but targets 3D Heisenberg spins with LLG precession rather than 2D inertial mechanical rotors with symplectic Lagrangian integration.
- **flatspin** (Jensen et al., _Phys. Rev. B_ **106**, 064408, 2022; arXiv:2002.11401): OpenCL-accelerated Python simulator for large-scale 2D artificial spin ice (up to millions of dipoles) using generalized Stoner–Wohlfarth switching and Arrhenius–Néel thermal dynamics. Supports headless batch sweeps and custom 2D geometries, but uses discrete/hysteretic switching rather than continuous Hamiltonian/Lagrangian rotor dynamics.
- **Magnet Lattice** (this lab): Zero-dependency ES6 browser + Node.js lab uniquely combining exact analytic dipole Hessian/normal modes, symplectic Verlet & implicit-midpoint variational integrators, $D_4 \times \mathbb{Z}_2$ symmetry-reduced minima cataloguing, and directional basin-escape bisection with warm-started transition graphs. Currently lacks headless CLI sweeps, CI-NEB saddle searches, and GPU/WebWorker acceleration.

---

## 5. Comparative Matrix

| System / Work                                  | State Space & DOFs                                                         | Dynamics / Solver                                                                                         | Landscape & Stability Tools                                                                                                    | Symmetry & Boundary Support                              | Scale & Runtime                                                  |
| :--------------------------------------------- | :------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------- | :--------------------------------------------------------------- |
| **Magnet Lattice (this lab)**                  | 2D coplanar rotors $\theta_i \in \mathbb{T}^N$, arbitrary planar positions | 2nd-order inertial ($I\ddot{\theta} = \tau - \gamma\dot{\theta}$); Verlet & implicit-midpoint variational | Analytic Hessian modes, $D_4\times\mathbb{Z}_2$ sweep, MC basin share, ray-bisection radii, ray-max barriers, transition graph | Open boundaries; $D_4 \times \mathbb{Z}_2$ deduplication | $N \lesssim 50$ interactive JS (CPU, `Float64Array`); Node tests |
| **Prakash & Henley (1990)**                    | 2D planar dipoles on infinite square/honeycomb lattices                    | Analytic spin-wave & perturbation theory (thermal/dilution)                                               | Ground-state manifold & order-by-disorder free energy                                                                          | Periodic / thermodynamic limit ($N \to \infty$)          | Analytical / small-cell numerics                                 |
| **flatspin** (Jensen et al., 2022)             | 2D Ising/Stoner–Wohlfarth nanomagnets on ASI lattices                      | Overdamped hysteretic switching + Arrhenius–Néel thermal kicks                                            | Hysteresis, vertex statistics, reservoir-computing benchmarks                                                                  | Open & periodic 2D geometries                            | $N \sim 10^3\text{--}10^6$ (Python + OpenCL GPU)                 |
| **Spirit** (Müller et al., 2019)               | 3D unit spins $\mathbf{s}_i \in (S^2)^N$ on arbitrary lattices             | 1st-order LLG spin precession + damping                                                                   | Minimization, GNEB exact saddle/MEP search, harmonic TST                                                                       | Open & periodic 1D/2D/3D                                 | $N \sim 10^3\text{--}10^6$ (C++ / CUDA / Python / WebGL)         |
| **MuMax3** (Vansteenkiste et al., 2014)        | Continuum 3D magnetization $\mathbf{m}(\mathbf{r}, t)$ on FD grid          | 1st-order continuum LLG (RK/adaptive)                                                                     | Energy minimization, hysteresis, spin-wave spectra                                                                             | Open & periodic 3D FD grids                              | $10^5\text{--}10^7$ cells (Go + CUDA GPU)                        |
| **Menck et al. (2013) / Asenjo et al. (2014)** | General multistable ODEs / jammed soft-sphere packings                     | Trajectory integration / conjugate-gradient quenching                                                     | Monte Carlo basin stability $\hat{p}$; exact MC basin hyper-volumes                                                            | Problem-dependent                                        | $N \le 128$ particles (Asenjo) / network grids                   |

---

## 6. Novelty, Gaps & Open Questions

### What Is Well-Established

- The 2D point-dipole potential $U(\boldsymbol{\theta})$, its continuous microvortex degeneracy on infinite square lattices (Belobrov et al., 1983; Prakash & Henley, 1990), and finite-size lifting into discrete minima.
- Second-order symplectic Velocity-Verlet and midpoint variational Lagrange–d'Alembert integrators (Marsden & West, 2001; Hairer et al., 2006).
- Monte Carlo basin stability (Menck et al., 2013) and symmetry-reduced energy-landscape graphs (Becker & Karplus, 1997; Wales, 2003).

### What Appears Novel or Underexplored

1. **Joint linear vs. global basin-geometry profiling of finite 2D dipolar rotor clusters:** While infinite-lattice ground states and ASI Ising vertices are well studied, there is little systematic empirical data comparing _linear_ stiffness ($\lambda_{\min}$), _directional_ escape radii (single-core vs. softest normal mode vs. random rays), _star-shaped_ radial volume estimates (`ballVolumeFraction`), and _unbiased Monte Carlo_ basin stability ($\hat{p}$) across finite 2D dipolar geometries ($L \times L$ squares, aspect-ratio rectangles, rings, and vacancy-defected lattices).
1. **Non-monotonicity (re-entrant / fractal-like basin boundaries) along straight rays in dipolar landscapes:** The lab's monotonicity spot-checks (`monotone: false`) directly detect rays that leave a basin and re-enter it at larger amplitude—a geometric signature of folded/non-star-shaped basins whose prevalence as a function of $N$, frustration, and geometry is uncharacterized.
1. **Ray-maximum barrier upper bounds vs. true MEP/CI-NEB saddle heights:** Comparing the cheap 1D ray-maximum barrier (`_barrier()`) against true index-1 saddle barriers (e.g., via CI-NEB or eigenvector-following) on dipolar landscapes would quantify when simple single-magnet or normal-mode pushes accurately predict the lowest transition pathway and when cooperative multi-rotor pathways undercut them.
1. **Inertial vs. overdamped basin selection:** Because `magnet-lattice` supports both gradient-flow relaxation (`relax()`) and inertial damped Lagrangian dynamics (`verletStep` / `variationalStep` with finite $\gamma > 0$), it can probe how finite inertia $I/\gamma^2$ reshapes basin stability and enables ballistic barrier crossing compared to gradient descent.

### Research Gaps Feeding `docs/research-agenda.md`

- **Gap 1 (Linear vs. Non-local Stability):** Does $\lambda_{\min}$ predict basin stability $\hat{p}$ or minimum single-core escape radius in frustrated finite dipole arrays, or do soft-mode states paradoxically dominate basin volume?
- **Gap 2 (Basin Convexity & Star-Shaped Volume Bias):** How accurately does the low-cost `ballVolumeFraction` estimator track true Monte Carlo basin share $\hat{p}$ as $N$ grows and non-monotone rays proliferate?
- **Gap 3 (Cooperative vs. Local Escape Pathways):** How does the ratio of ray-maximum barrier to true CI-NEB saddle barrier scale with lattice size $N$ and geometry (square vs. triangular vs. defected)?
- **Gap 4 (Inertial Basin Reshaping):** How do damping $\gamma$ and integrator choice (`verlet` vs. `variational`) alter basin-of-attraction shares when relaxing from random initial conditions with finite inertia?

---

## 7. Annotated Bibliography

1. J. M. Luttinger and L. Tisza, _"Theory of Dipole Interaction in Crystals"_, _Physical Review_ **70**, 954–1000 (1946); Erratum: _Phys. Rev._ **72**, 257 (1947). — Foundational quadratic-form analysis of classical dipole–dipole ground states on Bravais lattices.
1. P. I. Belobrov, R. S. Gekht, and V. A. Ignatchenko, _"Ground state in systems with dipole interaction"_, _Sov. Phys. JETP_ **57**(3), 636–642 (1983) [_Zh. Eksp. Teor. Fiz._ **84**, 1097–1108]. — Established the continuously degenerate four-sublattice microvortex ground state of classical dipole lattices and finite-cluster boundary effects.
1. S. Prakash and C. L. Henley, _"Ordering due to disorder in dipolar magnets on two-dimensional lattices"_, _Physical Review B_ **42**(10), 6574–6585 (1990), DOI: `10.1103/PhysRevB.42.6574`. — Analyzed 2D square and honeycomb dipolar $XY$ models and degeneracy lifting via fluctuations and dilution.
1. O. M. Becker and M. Karplus, _"The topology of multidimensional potential energy surfaces: Theory and application to peptide structure and kinetics"_, _Journal of Chemical Physics_ **106**, 1495–1517 (1997), DOI: `10.1063/1.473299`. — Introduced disconnectivity graphs and basin-to-basin kinetics for multidimensional energy landscapes.
1. K. De'Bell, A. B. MacIsaac, and J. P. Whitehead, _"Dipolar effects in magnetic thin films and quasi-two-dimensional systems"_, _Reviews of Modern Physics_ **72**(1), 225–257 (2000), DOI: `10.1103/RevModPhys.72.225`. — Authoritative review of magnetic ordering and domain patterns in quasi-2D dipolar systems.
1. G. Henkelman, B. P. Uberuaga, and H. Jónsson, _"A climbing image nudged elastic band method for finding saddle points and minimum energy paths"_, _Journal of Chemical Physics_ **113**(22), 9901–9904 (2000), DOI: `10.1063/1.1329672`. — Standard algorithm for converging exact index-1 saddle points and minimum-energy paths between minima.
1. J. E. Marsden and M. West, _"Discrete mechanics and variational integrators"_, _Acta Numerica_ **10**, 357–514 (2001), DOI: `10.1017/S096249290100006X`. — Foundational derivation of discrete Euler–Lagrange and Lagrange–d'Alembert variational integrators used in `src/model/integrator.js`.
1. D. J. Wales, _Energy Landscapes: Applications to Clusters, Biomolecules and Glasses_, Cambridge University Press (2003), ISBN `978-0-521-81415-7`. — Standard monograph on stationary-point databases, symmetry factors, saddle searches, and energy-landscape topology.
1. E. Hairer, C. Lubich, and G. Wanner, _Geometric Numerical Integration: Structure-Preserving Algorithms for Ordinary Differential Equations_ (2nd ed.), Springer (2006), ISBN `978-3-540-30666-5`. — Rigorous backward error analysis of Störmer–Verlet and implicit-midpoint symplectic integrators.
1. P. J. Menck, J. Heitzig, N. Marwan, and J. Kurths, _"How basin stability complements the linear-stability paradigm"_, _Nature Physics_ **9**(2), 89–92 (2013), DOI: `10.1038/nphys2516`. — Introduced Monte Carlo basin stability as a non-local complement to eigenvalue-based linear stability.
1. C. Nisoli, R. Moessner, and P. Schiffer, _"Colloquium: Artificial spin ice: Designing and imaging magnetic frustration"_, _Reviews of Modern Physics_ **85**, 1473–1490 (2013), DOI: `10.1103/RevModPhys.85.1473` (arXiv:1306.0825). — Comprehensive review of 2D frustrated nanomagnet arrays closely related to planar dipolar lattices.
1. D. Asenjo, F. Paillusson, and D. Frenkel, _"Numerical Calculation of Granular Entropy"_, _Physical Review Letters_ **112**, 098002 (2014) (arXiv:1312.0907). — Developed high-dimensional Monte Carlo basin-volume integration for energy-landscape minima.
1. A. Vansteenkiste, J. Leliaert, M. Dvornik, M. Helsen, F. García-Sánchez, and B. Van Waeyenberge, _"The design and verification of MuMax3"_, _AIP Advances_ **4**, 107133 (2014). — Reference paper for the GPU-accelerated continuum micromagnetic simulator MuMax3.
1. J. Schönke, T. M. Schneider, and I. Rehberg, _"Infinite geometric frustration in a cubic dipole cluster"_, _Physical Review B_ **91**, 020410 (2015), DOI: `10.1103/PhysRevB.91.020410`. — Demonstrated continuous ground-state degeneracy in finite clusters of freely rotating macroscopic magnetic dipoles.
1. M. Molerón, C. Chong, A. J. Martínez, M. A. Porter, P. G. Kevrekidis, and C. Daraio, _"Nonlinear excitations in magnetic lattices with long-range interactions"_, _New Journal of Physics_ **21**, 063032 (2019). — Experimental and theoretical study of long-range $r^{-3}$ dipole coupling and discrete breathers in macroscopic magnetic lattices.
1. G. P. Müller, M. Hoffmann, C. Dißelkamp, D. Schürhoff, S. Mavros, M. Sallermann, N. S. Kiselev, H. Jónsson, and S. Blügel, _"Spirit: Multifunctional framework for atomistic spin simulations"_, _Physical Review B_ **99**, 224414 (2019). — Multifunctional atomistic spin-dynamics and GNEB transition-path framework.
1. J. H. Jensen, A. Strømberg, O. R. Lykkebø, A. Penty, J. Leliaert, M. Själander, E. Folven, and G. Tufte, _"flatspin: A large-scale artificial spin ice simulator"_, _Physical Review B_ **106**(6), 064408 (2022), DOI: `10.1103/PhysRevB.106.064408` (arXiv:2002.11401). — OpenCL-accelerated Python simulator for large-scale 2D dipolar artificial spin ice.
