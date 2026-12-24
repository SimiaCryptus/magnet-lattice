# Magnet Lattice: Background Knowledge & Intuition

> **What this guide covers:** Everything you need to understand what the **Magnet Lattice** lab simulates, how to read its canvas and analysis charts, what the math underneath actually does, and what every slider and button controls—without needing to read the source code first. Unfamiliar mathematical terms link to the site-wide [Mathematical Glossary](../../../../glossary/index.html).

---

## 1. Big Picture & Why It Matters

Picture a wooden pegboard where every peg holds a small, flat magnetic disk that can spin freely like a compass needle, but cannot slide off its peg. Drop two disks next to each other and they immediately twist to point **head-to-tail** (North pole facing South pole). Now drop nine, twelve, or sixteen disks onto a square grid and let go.

Suddenly, **not every pair of neighbors can be happy at the same time**:

- Along a straight horizontal row, head-to-tail alignment wants all arrows pointing right ($\rightarrow\;\rightarrow$).
- Between two magnets stacked vertically, head-to-tail wants them pointing up-and-down, while side-by-side neighbors prefer to point in *opposite* directions ($\rightarrow$ above $\leftarrow$) so that each North pole sits closest to the other's South pole.
- On a 2D grid, these competing preferences create **geometric frustration**—a tug-of-war where magnets settle into closed flux loops (**microvortices**), striped **antiparallel columns**, or competing **metastable** arrangements separated by energy hills.

This simple mechanical toy sits at the crossroads of several rich areas of physics and applied math:

- **Condensed-matter physics & artificial spin ice:** Nanoscale magnetic islands arranged on lattices exhibit [geometric frustration](../../../../glossary/index.html), emergent flux loops, and multiple stable memory states.
- **Classical mechanics & geometric integration:** Because the magnets have rotational inertia and spin without friction when damping $\gamma = 0$, simulating them faithfully requires **[symplectic integrators](../../../../glossary/index.html)** that keep energy bounded over thousands of oscillations.
- **Energy landscapes & dynamical systems:** A lattice of $N$ magnets lives in an $N$-dimensional space of angles. Finding all stable patterns, measuring how hard each pattern is to tip over (**[basin stability](../../../../glossary/index.html)**), and computing its natural vibration shapes (**[normal modes](../../../../glossary/index.html)**) mirror the exact tools used in protein folding, power-grid resilience, and metamaterial design.

```mermaid
flowchart LR
    A["1. Draw Mode<br/>Place magnets on grid<br/>& set initial angles"] --> B["2. Simulate Mode<br/>Symplectic integration<br/>(Verlet / Variational)"]
    A --> C["3. Analyze Mode<br/>Relax, sweep minima,<br/>modes & basins"]
    B --> D["Live Motion & Readouts<br/>Angles θ(t), E, T, U, L, ΔE/E₀"]
    C --> E["Landscape & Spectrum<br/>Catalog, Transition Graph,<br/>Coupling Matrix & Mode Preview"]
```

---

## 2. Prerequisites & Mental Models

You only need high-school trigonometry, basic derivatives (slope = zero at the bottom of a valley), and a rough sense of what an average or vector is. Four mental models make the entire lab click immediately:

### Mental Model 1: Compass Needles on a Pegboard (Head-to-Tail vs. Side-by-Side)

Two bar magnets interact differently depending on where they sit relative to each other:

- **End-to-end (head-to-tail):** Pointing the same way along the line connecting them ($\rightarrow\;\rightarrow$) is the *deepest* energy well ($U = -2 c_{ij}$).
- **Side-by-side (antiparallel):** Sitting parallel to each other perpendicular to the connecting line, pointing in *opposite* directions ($\uparrow\;\downarrow$), is also attractive, though half as strong ($U = -c_{ij}$).
- **Head-to-head ($\rightarrow\;\leftarrow$) or side-by-side parallel ($\uparrow\;\uparrow$):** Repulsive ($U = +2c_{ij}$ and $+c_{ij}$ respectively)—the magnets twist away immediately.

Because the force falls off as $1/r^3$ (the cube of distance), nearest neighbors dominate, but diagonal and next-nearest neighbors still nudge the final pattern!

### Mental Model 2: A Marble Rolling on an $N$-Dimensional Mountain Range

Each magnet has one angle $\theta_i \in [-\pi, \pi)$. Together, the $N$ angles form a point $\boldsymbol{\theta} = (\theta_0, \dots, \theta_{N-1})$ on an $N$-dimensional doughnut (torus) $\mathbb{T}^N$. The total magnetic energy $U(\boldsymbol{\theta})$ is the height of a landscape over that space:

- **Valleys (local minima):** Stable resting patterns. A magnet nudged slightly rolls back to the bottom.
- **Basins of attraction:** The "watershed" around each valley—every starting arrangement that drains into that valley when you relax or add damping.
- **Mountain passes (index-1 saddles):** The lowest ridge you must cross to tip one stable pattern into another.
- **Zero damping ($\gamma = 0$) vs. Damping ($\gamma > 0$):** With $\gamma = 0$, the marble rolls forever without losing energy. With $\gamma > 0$, friction drains its kinetic energy until it settles into a valley.

### Mental Model 3: Symmetries Mean Many Pictures Are the Same State

If you rotate a $3\times 3$ square of magnets by $90^\circ$, mirror it, or flip every North pole to South ($\theta_i \mapsto \theta_i + \pi$), the physics and energy are completely identical. Rather than cluttering the **Stable states** catalog with 8 or 16 rotated/flipped copies of the same pattern, **Analyze** mode automatically merges symmetry-equivalent patterns into a single catalog entry and reports how many distinct copies (**orbit** size) it represents.

### Mental Model 4: Stiffness (Local Curvature) vs. Basin Size (Global Stability)

A deep, narrow canyon can have steep walls (high **linear stiffness** $\lambda_{\min}$) yet still be tiny compared to a wide, gently sloped bowl (low $\lambda_{\min}$). One of the coolest surprises in this lab is that **stiffer equilibria do not always have larger basins**—in frustrated $3\times 3$ and vacancy-defected lattices, a very soft state can capture more of configuration space than a much stiffer competitor!

---

## 3. Visual Vocabulary: Reading the Screen

### Main Canvas (`#scene`)

- **Grid dots & dashed boundary:** Integer grid cells (`pitch` px apart). A dashed box marks the bounded grid extent ($\pm 8$ cells by default); a small `+` crosshair marks the origin `(0, 0)`.
- **Magnetic disks:** Dark slate circles with a blue-grey rim. Inside each disk:
  - **Red half with arrowhead:** North pole (direction of $\theta_i$).
  - **Blue half:** South pole (direction of $\theta_i + \pi$).
  - **Grey ID number** (top-right of each disk): Unique magnet ID (toggled in **⚙ Settings → ⚙ Grid & Dipole… → Show magnet ids**).
  - **Light-blue ring:** Magnet currently under the mouse cursor.
  - **Gold ring:** Pair of magnets highlighted when hovering a cell in the **Coupling matrix**.
- **Coupling lines** (Analyze mode, when **Show coupling lines** is checked): Colored lines drawn between disk edges showing entries of the normalized coupling matrix $C_{ij}$ (pairs with $|C_{ij}| < 0.03$ are hidden to avoid clutter):
  - **Red lines ($H_{ij} > 0$):** Pushing magnet $i$ clockwise pulls magnet $j$ *counter-clockwise* (opposing restoring coupling).
  - **Blue lines ($H_{ij} < 0$):** Pushing magnet $i$ clockwise pulls magnet $j$ *clockwise* (cooperative coupling).
  - **Line thickness & opacity:** Proportional to coupling strength $|C_{ij}|$.
- **Normal-mode wedges** (Analyze mode, after **Compute modes**): Colored arc segments drawn outside each disk showing the selected eigenvector component $v_{k,i}$—**green** for positive twist ($v_{k,i} \ge 0$), **red** for negative twist ($v_{k,i} < 0$), with arc length proportional to amplitude.

### Simulate Mode Diagnostics (`⚙ Settings → Simulate → Diagnostics`)

| Readout | Meaning | What to Watch For |
| :--- | :--- | :--- |
| **`t`** | Elapsed simulation time | Advances by `substeps × h` per animation frame |
| **`E`** | Total mechanical energy $T + U$ | Stays nearly constant when $\gamma = 0$; decreases monotonically when $\gamma > 0$ |
| **`T`** | Kinetic energy $\frac{1}{2}I\sum \dot{\theta}_i^2$ | Rises as magnets accelerate; drops to `0` at rest |
| **`U`** | Dipole–dipole potential energy | Always **negative** at any stable minimum (see §4) |
| **`L`** | Total spin angular momentum $I\sum \dot{\theta}_i$ | **Not conserved** even at $\gamma = 0$, because fixed pegs push back on the substrate |
| **`ΔE/E₀`** | Relative energy drift $(E - E_0)/\lvert E_0 \rvert$ | Tiny bounded oscillation ($\sim 10^{-4}$–$10^{-3}$) when $\gamma = 0$; blows up if `h` is too large |

### Analyze Mode Charts (`⚙ Settings → Analyze`)

- **Stable states catalog (`Stable states` section):** Lists every symmetry-unique stationary point discovered by **Sweep**, sorted from lowest energy (`#1`, the ground state) upward. Clicking an entry loads it onto the canvas.
- **Transitions graph (`Transitions & Basins` section):** Maps how basins connect when you push a stable state past its tipping point:
  - **Nodes:** Vertical position = energy (lowest at bottom, highest at top). Larger radius = larger Monte Carlo basin share. Dashed virtual nodes (`new`, `saddle`) collect escapes into uncatalogued minima or saddles.
  - **Curved arrows:** Width $\propto$ number of escaping rays landing on that target. Color encodes the straight-ray energy climb $\Delta U$ (**amber** = low barrier / easy flip; **violet** = high barrier / hard flip). Self-loops mean a push flipped the state into a symmetry-equivalent copy of itself (such as inverting all poles).
- **Coupling matrix (`Normal Modes` section):** An $N \times N$ diverging heatmap (**blue** = negative $C_{ij}$, **white** = zero, **red** = positive $C_{ij}$). Hovering a cell lights up its row/column and highlights that exact magnet pair in gold on the canvas.
- **Eigen-spectrum (`Normal Modes` section):** Vertical bars showing the signed normal-mode frequencies $\omega_k$ sorted from softest (left) to stiffest (right). **Green bars** above the midline are stable oscillatory modes ($\omega_k \ge 0$); **red bars** below the midline are unstable directions ($\omega_k < 0$, meaning the state is a saddle or hilltop, not a minimum).

---

## 4. How It Works Under the Hood (Gentle Math)

For the full formal derivation, see [algorithm-and-math.md](../algorithm-and-math.md). Here is the essential physics behind what you see on screen.

### Dipole–Dipole Potential Energy

Each magnet $i$ sits at grid position $\mathbf{r}_i = (x_i, y_i)$ (measured in dimensionless grid-cell units) and points at angle $\theta_i$. For every pair $(i, j)$ separated by distance $r_{ij}$ along bond angle $\phi_{ij}$, the interaction energy is:

$$U_{ij}(\theta_i, \theta_j) = \frac{k m^2}{r_{ij}^3} \Big[\cos(\theta_i - \theta_j) - 3\cos(\theta_i - \phi_{ij})\cos(\theta_j - \phi_{ij})\Big].$$

- The prefactor $c_{ij} = k m^2 / r_{ij}^3$ sets the interaction strength—doubling the distance weakens the force by $8\times$.
- The first term $\cos(\theta_i - \theta_j)$ prefers *antiparallel* neighbors; the second term $-3\cos(\theta_i - \phi_{ij})\cos(\theta_j - \phi_{ij})$ strongly rewards aligning *along the bond axis* head-to-tail.
- Summing over all distinct pairs gives the total potential energy $U(\boldsymbol{\theta}) = \sum_{i < j} U_{ij}$.

### Torque, Inertia, and Damping

Each magnet feels a magnetic twisting torque $\tau_i = -\partial U / \partial \theta_i$ plus viscous drag $-\gamma \dot{\theta}_i$, obeying Newton's rotational law:

$$I\ddot{\theta}_i = \tau_i(\boldsymbol{\theta}) - \gamma \dot{\theta}_i.$$

When $\gamma = 0$, total energy $E = \frac{1}{2}I\sum_i \dot{\theta}_i^2 + U(\boldsymbol{\theta})$ is conserved. When $\gamma > 0$, energy drains at rate $dE/dt = -\gamma \sum_i \dot{\theta}_i^2 \le 0$.

To step forward by timestep $h$ without artificial energy drift, the lab offers two **second-order symplectic integrators**:

1. **Störmer–Verlet (`verlet`):** Fast, explicit, and symplectic at $\gamma = 0$. Stable as long as $h\,\omega_{\max} < 2$.
1. **Variational (Newton) (`variational`):** An implicit-midpoint discrete-Lagrangian integrator solved by Newton's method at every step. It handles stiff systems and larger timesteps stably without linear blow-up, at higher $\mathcal{O}(N^3)$ cost per step.

### Normal Modes & a Neat Exact Theorem

Near an equilibrium $\boldsymbol{\theta}^*$, the curvature of the energy landscape is captured by the symmetric $N \times N$ **Hessian matrix** $H_{ab} = \partial^2 U / \partial\theta_a \partial\theta_b$. Its eigenpairs $H\mathbf{v}_k = \lambda_k \mathbf{v}_k$ give the **normal modes**—independent collective wobble shapes $\mathbf{v}_k$ with angular frequencies $\omega_k = \sqrt{\lambda_k / I}$ (displayed as negative $-\sqrt{-\lambda_k / I}$ when $\lambda_k < 0$ to flag instability).

A remarkable exact identity holds for *every* planar dipole lattice:

$$\operatorname{Tr}(H(\boldsymbol{\theta})) = \sum_{i=0}^{N-1} H_{ii}(\boldsymbol{\theta}) = -2\,U(\boldsymbol{\theta}).$$

Because every eigenvalue of a stable minimum must be positive ($\lambda_k > 0$), their sum $\operatorname{Tr}(H)$ is positive—which proves **no stable equilibrium can ever have $U \ge 0$**. Every resting magnet pattern you find must have strictly negative potential energy!

### Concept-to-Code Map

| Concept | Source File | Key Function / Class |
| :--- | :--- | :--- |
| Pairwise dipole potential, torque, Hessian | `src/model/physics.js` | `buildPairs()`, `energy()`, `torque()`, `hessian()` |
| Symplectic integrators | `src/model/integrator.js` | `verletStep()`, `variationalStep()`, `step()` |
| Equilibrium relaxation & normal modes | `src/model/analysis.js` | `relax()`, `analyze()` |
| Symmetry-reduced landscape sweep | `src/model/analysis.js` | `MinimaSweep`, `latticeSymmetries()`, `describeState()` |
| Basin bisection & transition graph | `src/model/analysis.js` | `BasinAnalysis`, `ballVolumeFraction()`, `transitionGraph()` |
| Dense linear algebra (LU & Jacobi eigen) | `src/math/linalg.js` | `luSolve()`, `jacobiEigen()` |
| Lattice layout & JSON import/export | `src/model/lattice.js`, `src/io/serialize.js` | `Lattice`, `exportJSON()`, `importJSON()` |
| Canvas, heatmap, spectrum & graph rendering | `src/ui/canvas.js`, `heatmap.js`, `graph.js` | `SceneRenderer`, `renderHeatmap()`, `renderTransitionGraph()` |

### Honest Notes: Where the App Simplifies or Differs from Prose Docs

- **Symplectic conservation is bounded, not machine-exact:** `idea.md` describes the variational integrator as conserving energy "to machine precision," whereas in reality both symplectic integrators preserve a *modified* Hamiltonian—producing small, bounded $\mathcal{O}(h^2)$ energy oscillations with no long-term drift (`test/integrator.test.js`).
- **Straight-ray barriers vs. curved saddle paths:** The **Transitions** graph measures the highest energy along a *straight line* in angle space (`ΔU`). On small clusters (`2×1`, `2×2`) this is exact, but on larger frustrated clusters (`3×3`, `4×4`) magnets can cooperate along a curved path that undercuts the straight-ray barrier by $5\times$–$11\times$. Also note the UI state-detail readout writes `(ΔU ≥ ...)` for the minimum straight-ray barrier, even though each straight-ray barrier is an *upper bound* on the true saddle height.
- **Mode animation speed is purely visual:** Clicking **Animate mode** oscillates the chosen eigenvector at a fixed visual phase step (`0.08` rad/frame) and fixed amplitude (`0.6` rad), regardless of the true frequency $\omega_k$ or whether the mode is unstable.
- **Symmetry reduction covers square ($D_4$) symmetries:** `latticeSymmetries()` factors out the 8 square rotations/reflections plus global dipole flip ($\mathbb{Z}_2$). If you disable grid snapping and build a 5-fold ring or triangular cluster, 3-fold or 5-fold rotational symmetries are not automatically merged.
- **Unseeded browser sweeps:** In the web UI, **Sweep** and **Basins** use `Math.random()`, so exact random hit counts vary slightly from click to click. The headless CLI (`tools/cli.mjs`) injects a deterministic PRNG (`--seed`) for exact reproducibility.

---

## 5. Control Panel Decoded

The interface uses a full-viewport canvas with a minimal floating **HUD bar** at the top (**Draw / Simulate / Analyze** mode buttons, **▶ Play / ⏸ Pause**, **⏭ Step**, **↺ Reset**, live magnet telemetry, and **⚙ Settings**). Clicking **⚙ Settings** (or pressing `S` or `,`) opens a floating (or right-dockable via `◧`) settings popup with a live **Filter settings…** search box and five tabs: **Draw**, **Simulate**, **Analyze**, **Visuals**, and **About**.

### Floating HUD, Visuals & Draw Tab Controls

| UI Location & Label | Code Name | Default & Range | What It Does |
| :--- | :--- | :--- | :--- |
| **HUD → Draw / Simulate / Analyze** | `mode` (`draw`, `sim`, `analysis`) | `draw` | Switches between building layouts, running physics dynamics, and mapping equilibria/modes (syncs with the matching tab in **⚙ Settings**). |
| **HUD → ▶ Play / ⏸ Pause** (`Space`) | `running` | Paused | Starts or pauses real-time integration. |
| **HUD → ⏭ Step** | `doStep()` | — | Advances the simulation by a single timestep `h`. |
| **HUD → ↺ Reset** | `initSim()` | — | Restores the initial angles from when you entered Simulate mode and zeros velocities. |
| **HUD → ⚙ Settings** (`S` / `,`) | `#settings-popup` | Closed | Toggles the centralized settings popup (tabs: **Draw**, **Simulate**, **Analyze**, **Visuals**, **About**). |
| **⚙ Settings → Draw → Clear all** | `#clear` | — | Removes all magnets from the lattice (**Lattice & Placement** section). |
| **⚙ Settings → Draw → ★ Favorites** | `#exp-favorites-mount` | — | Saves and reloads favorite lattice configurations. |
| **⚙ Settings → Draw → Data (JSON)** | `#export`, `#import`, `#json` | — | Serializes/loads the complete lattice, parameters, and optional catalog as JSON (also accessible via footer **{ } JSON ▾** and **🔗 Share ▾**). |
| **⚙ Settings → Visuals → ⌖ Reset view** (`0`) | `renderer.resetView()` | zoom `1`, offset `[0,0]` | Re-centers and resets pan/zoom on the canvas; **Color Theme** lives below it in the same tab. |
| **⚙ Settings (footer) → ⚙ Grid & Dipole…** | `#config-dialog` | — | Opens grid pitch (`48` px, `8–200`), grid extent (`8`, `0–256`, `0` = unbounded), **Snap placement to grid** (`true`), **Dipole strength m** (`1.0`, `≥ 0.01`), **Sub-steps per animation frame** (`4`, `1–64`), **Show magnet ids** (`true`), and **Forget saved state & reload**. |

### Simulate Tab Controls (`⚙ Settings → Simulate`)

| UI Label | Symbol / Code | Default & Range | What Turning It Up / Down Does |
| :--- | :--- | :--- | :--- |
| **Coupling k** | $k$ (`params.k`) | `1.0` (`0.1`–`10`, step `0.1`) | Scales all dipole–dipole forces and energies linearly. Higher `k` = stiffer, faster oscillations. |
| **Inertia I** | $I$ (`params.I`) | `1.0` (`0.1`–`10`, step `0.1`) | Rotational heaviness of each disk. Higher `I` = slower swings ($\omega \propto 1/\sqrt{I}$) and stronger momentum carry-through. |
| **Damping γ** | $\gamma$ (`params.gamma`) | `0.00` (`0`–`2`, step `0.01`) | Viscous friction. At `0`, energy is conserved forever; turning it up causes magnets to settle into a local valley. |
| **Timestep h** | $h$ (`#h`) | `0.020` (`0.001`–`0.1`, step `0.001`) | Integration step size. Smaller `h` = higher accuracy; too large `h` with Verlet causes energy blow-up. |
| **Integrator** | `#integrator` | `Störmer–Verlet` \| `Variational (Newton)` | Chooses explicit Verlet (fast) or implicit-midpoint variational (handles stiff/large-`h` dynamics cleanly). |

### Analyze Tab Controls (`⚙ Settings → Analyze`)

| Section & UI Label | Symbol / Code | Default & Range | What It Does |
| :--- | :--- | :--- | :--- |
| **Stable states → Random starts** + **Sweep** | $M_{\text{starts}}$ (`#sweep-starts`) | `200` (`1`–`5000`) | Relaxes structured seeds plus random initial angles to catalog every symmetry-unique stable state (and any saddles hit). |
| **Stable states → Clear catalog** | `#catalog-clear` | — | Empties the discovered stable-state catalog and transition graph. |
| **Normal Modes → Relax to equilibrium** | `#relax` | — | Slides the current arrangement straight downhill (`relax()`) to its nearest stationary point. |
| **Normal Modes → Compute modes** | `#analyze` | — | Computes the [Hessian](../../../../glossary/index.html), **Coupling matrix**, **Eigen-spectrum**, and normal-mode eigenvectors for the current configuration. |
| **Normal Modes → Show coupling lines** | `#show-coupling` | Checked (`true`) | Overlays red/blue coupling lines between magnets on the canvas during mode inspection. |
| **Normal Modes → Mode** slider / `←` `→` keys | `#mode-pick` | `0` to $N-1$ | Selects which normal mode to inspect (`ω` readout and canvas wedges). |
| **Normal Modes → Animate mode** | `#anim-mode` | Off | Toggles a smooth visual oscillation preview of the selected normal mode on the canvas. |
| **Transitions & Basins → Random directions** + **Basins** | $R_{\text{dirs}}$ (`#basin-dirs`) | `8` (`0`–`200`) | Bisects escape radii along every single-magnet, normal-mode, and random ray to build the **Transitions** graph and estimate basin volume. |

---

## 6. Further Reading & Accessible Resources

1. **Wikipedia — Magnetic dipole–dipole interaction** ([en.wikipedia.org/wiki/Magnetic_dipole–dipole_interaction](https://en.wikipedia.org/wiki/Magnetic_dipole%E2%80%93dipole_interaction)): Clear geometric derivation of the $1/r^3$ interaction energy formula and why head-to-tail alignment beats side-by-side alignment by a factor of two.
1. **Wikipedia — Verlet integration** ([en.wikipedia.org/wiki/Verlet_integration](https://en.wikipedia.org/wiki/Verlet_integration)): Accessible introduction to Störmer–Verlet / Velocity-Verlet stepping and why time-reversible symplectic integrators avoid long-term energy drift.
1. **C. Nisoli, R. Moessner & P. Schiffer (2013)**, *"Colloquium: Artificial spin ice: Designing and imaging magnetic frustration"*, *Rev. Mod. Phys.* 85, 1473 ([arXiv:1306.0825](https://arxiv.org/abs/1306.0825)): A visual, readable tour of geometric frustration and flux patterns in 2D arrays of nanomagnets.
1. **P. J. Menck, J. Heitzig, N. Marwan & J. Kurths (2013)**, *"How basin stability complements the linear-stability paradigm"*, *Nature Physics* 9, 89–92 ([DOI: 10.1038/nphys2516](https://doi.org/10.1038/nphys2516)): Short, landmark paper explaining why local eigenvalues ($\lambda_{\min}$) cannot tell the whole stability story—and why Monte Carlo basin share is essential.
1. **E. Hairer, C. Lubich & G. Wanner (2003)**, *"Geometric numerical integration illustrated by the Störmer–Verlet method"*, *Acta Numerica* 12, 399–450 ([DOI: 10.1017/S0962492902000144](https://doi.org/10.1017/S0962492902000144)): The clearest exposition of why symplectic integrators conserve a nearby "shadow" Hamiltonian with bounded $\mathcal{O}(h^2)$ energy oscillation.
1. **J. Schönke, T. M. Schneider & I. Rehberg (2015)**, *"Infinite geometric frustration in a cubic dipole cluster"*, *Phys. Rev. B* 91, 020410 ([DOI: 10.1103/PhysRevB.91.020410](https://doi.org/10.1103/PhysRevB.91.020410)): Real tabletop experiments with macroscopic freely rotating magnetic dipoles showing continuous frustration and soft modes.
