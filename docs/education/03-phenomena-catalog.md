# Magnet Lattice: Phenomena Catalog

> **Purpose:** A visual and quantitative field guide to the **7 empirically confirmed phenomena** in **Magnet Lattice**. Every entry links a vivid visual signature to its exact reproducible recipe from [02-cli-and-discovery.md](02-cli-and-discovery.md) and its physical explanation from [01-background.md](01-background.md).

---

## 1. Phenomena Overview Matrix

| ID & Name | Regime Category | Key Parameter Setting | Visual Signature | Core Concept Illustrated | Lab & Episode |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P1: Symplectic Dimer Dance** | Conservative periodic | `rect:2x1`, `k=1, I=1, γ=0, h=0.02` | Two dipoles swing perpetually; `E` stays flat while `L` oscillates | Symplectic energy conservation & broken $SO(2)$ angular momentum | [Exp 1](04-ui-experiments.md#experiment-1-the-symplectic-dimer-dance) · [Ep 1](05-series-plan.md#episode-1-two-magnets-one-conservation-law) |
| **P2: Ferromagnetic 1D Chain** | Monostable equilibrium | `rect:4x1`, `k=1, I=1` | Four inline magnets snap head-to-tail ($\rightarrow\;\rightarrow\;\rightarrow\;\rightarrow$) | Dominant head-to-tail dipole attraction ($U = -2c_{ij}$) | [Exp 2](04-ui-experiments.md#experiment-2-chains-vs-loops-and-the-symmetry-trapped-saddle) · [Ep 2](05-series-plan.md#episode-2-chains-vortices-and-the-symmetry-trapped-saddle) |
| **P3: Symmetry-Trapped Saddle Point** | Unstable equilibrium (saddle) | `square:2`, uniform $\theta_i=0$ → **Relax** | Four magnets tilt slightly outward; **red negative bar** ($\omega_0=-1.33$) in spectrum | Index-1 saddle point & symmetry-preserving gradient descent | [Exp 2](04-ui-experiments.md#experiment-2-chains-vs-loops-and-the-symmetry-trapped-saddle) · [Ep 2](05-series-plan.md#episode-2-chains-vortices-and-the-symmetry-trapped-saddle) |
| **P4: Closed Flux-Loop Microvortex** | Monostable vortex | `square:2` or `ring:5`, `k=1, I=1` | Arrows form a tight head-to-tail closed loop ($\lvert\Gamma\rvert = 1.00$) | Geometric frustration resolved by flux closure | [Exp 3](04-ui-experiments.md#experiment-3-normal-modes-and-coupling-lines-on-a-microvortex) · [Ep 2](05-series-plan.md#episode-2-chains-vortices-and-the-symmetry-trapped-saddle) |
| **P5: Frustrated Bistability & Stiffness Inversion** | Multistable landscape | `square:3` ($N=9$), `starts=250` | Two competing states: soft striped ground state (`65–68%`) vs. $4\times$ stiffer vortex (`32–35%`) | Local stiffness ($\lambda_{\min}$) decoupled from global basin share ($\hat{p}$) | [Exp 4](04-ui-experiments.md#experiment-4-3x3-frustration-stiffness-inversion-and-damping) · [Ep 3](05-series-plan.md#episode-3-3x3-geometric-frustration--stiffness-inversion) |
| **P6: Vacancy-Induced 4-State Landscape** | Rich multistable + folded basins | `square:3:vac=4` ($N=8$, center removed) | 4 stable states & dense transition graph; stiffest vortex loses to $5.5\times$ softer `#2` | Defect-induced multistability & folded non-monotone basins | [Exp 5](04-ui-experiments.md#experiment-5-punching-a-hole-vacancy-induced-multistability) · [Ep 4](05-series-plan.md#episode-4-punching-a-hole-the-vacancy-landscape) |
| **P7: Verlet Blow-Up vs. Variational Rescue** | Numerical stability cliff | `square:2`, `k=10, I=0.1, γ=0, h=0.08` | Verlet spins wildly as `E` explodes to $2\times 10^4$; Variational stays calm | Linear stability limit $h\omega_{\max} < 2$ vs. A-stable implicit midpoint | [Exp 6](04-ui-experiments.md#experiment-6-breaking-the-integrator-verlet-vs-variational) · [Ep 5](05-series-plan.md#episode-5-breaking-the-integrator-verlet-vs-variational) |

---

## 2. Detailed Phenomenon Profiles

### P1: Symplectic Dimer Dance

- **What You See:** Place two magnets on adjacent cells (or use the app's default 2-magnet startup layout) and press **▶ Play** with **Damping γ** at `0.00`. The two red-and-blue compass needles swing back and forth in an endless, coupled choreography—exchanging kinetic energy `T` and potential energy `U` every fraction of a second. In the **Diagnostics** panel, `T` and `U` swing wildly in opposite directions, total energy `E` stays rock-steady (`ΔE/E₀ ~ 10⁻⁴`), and—surprisingly—total spin angular momentum `L` oscillates back and forth instead of staying zero!
- **Exact Parameter Recipe (R1):**
  - Geometry: `rect:2x1` ($N=2$) · `Coupling k = 1.0`, `Inertia I = 1.0`, `Damping γ = 0.00`, `Timestep h = 0.020`, `Integrator = Störmer–Verlet`.
  - CLI command: `node tools/cli.mjs run --preset rect:2x1 --k 1 --I 1 --gamma 0 --h 0.02 --integrator verlet --steps 2000 --init random --seed 1`
- **Quantitative Signature:** `E0 = 1.3831`, `Ef = 1.3830`, `maxAbsDE = 4.35e-4`, `maxAbsDEFirstHalf = 4.29e-4` (proving zero secular energy drift over 2,000 steps). At the head-to-tail equilibrium ($U = -2.0000$), exact normal-mode frequencies are $\omega = [1.0000, \sqrt{3} \approx 1.7321]$.
- **Why It Happens:** With $\gamma = 0$, the system is Hamiltonian, and Störmer–Verlet preserves a nearby modified Hamiltonian $\tilde{H} = E + \mathcal{O}(h^2)$ indefinitely. Meanwhile, `L` is *not* conserved because the fixed lattice pegs break rotational symmetry: $\tau_0 + \tau_1 = -3c_{01}\sin(\theta_0 + \theta_1 - 2\phi_{01}) \ne 0$ transfers angular momentum into the rigid pegboard.
- **Nearby Regimes & Sensitivity:** Nudge **Damping γ** from `0.00` to `0.20` and the perpetual dance immediately spirals down into the head-to-tail ground state ($U = -2.0$).

---

### P2: Ferromagnetic 1D Chain

- **What You See:** Lay four magnets in a single horizontal row (`rect:4x1`) and run **Sweep** in **Analyze** mode. Every single random starting configuration—100% of them—snaps into one clean pattern: all four red North arrows pointing straight along the row, head-to-tail ($\rightarrow\;\rightarrow\;\rightarrow\;\rightarrow$).
- **Exact Parameter Recipe (R4):**
  - Geometry: `rect:4x1` ($N=4$, cells `[-2,0], [-1,0], [0,0], [1,0]`) · `k = 1.0, I = 1.0`, `Random starts = 100`.
  - CLI command: `node tools/cli.mjs landscape --preset rect:4x1 --starts 100 --basins --random-dirs 8 --seed 101`
- **Quantitative Signature:** `catalogSize = 1`, `groundEnergy = -6.5741`, `groundLambdaMin = 1.7698`, `netMoment = 1.000`, `groundBasinShare = 100.0%`.
- **Why It Happens:** Along a 1D line, every bond angle is $\phi_{ij} = 0$, so the head-to-tail state simultaneously minimizes *every* pair interaction ($U_{ij} = -2 c_{ij}$)—not just nearest neighbors, but second- and third-nearest neighbors too! Zero geometric frustration means a single, stiff global minimum.
- **Nearby Regimes & Sensitivity:** Move just two of those four magnets onto a second row to form a $2\times 2$ square (`square:2`), and the ferromagnetic state instantly becomes *unstable* (P3), giving way to a closed flux loop (P4).

---

### P3: Symmetry-Trapped Saddle Point

- **What You See:** Click four cells in a $2\times 2$ square in **Draw** mode (so all four start at the default angle $\theta = 0$, pointing right). Switch to **Analyze**, click **Relax to equilibrium**, and then click **Compute modes**. The four arrows tilt slightly outward into a symmetric bow-tie pattern—and in the **Eigen-spectrum**, the leftmost bar drops **below the midline in bright red** ($\omega_0 = -1.328$)! Clicking **Animate mode** on Mode 0 shows all four magnets scissoring in alternating directions, eager to collapse into a circular loop.
- **Exact Parameter Recipe (R2):**
  - Geometry: `square:2` ($N=4$) initialized at uniform $\theta_i = 0$ · `k = 1.0, I = 1.0`.
  - CLI command: `node tools/cli.mjs relax --preset square:2 --seed 1`
- **Quantitative Signature:** `U = -2.6174`, `gradNorm = 2.96e-14` (exact stationary point), `values = [-1.7630, 0.4969, 2.2638, 4.2370]`, `omega = [-1.3278, 0.7049, 1.5046, 2.0584]`, `netMoment = 0.970`.
- **Why It Happens:** Gradient descent (`relax()`) preserves exact mirror symmetry: because the initial state $\theta_i = 0$ has zero force along the symmetry-breaking vortex direction, the solver slides straight to the bottom of the symmetric valley—which is actually a **mountain pass (index-1 saddle)** in the full 4D space! One negative Hessian eigenvalue ($\lambda_0 = -1.7630$) confirms it is unstable along exactly one collective coordinate.
- **Nearby Regimes & Sensitivity:** Nudge any single magnet by even $1^\circ$ and click **Relax to equilibrium** again—symmetry breaks immediately, and the four magnets snap into the closed microvortex (P4), dropping energy from `-2.617` all the way to `-6.707`!

---

### P4: Closed Flux-Loop Microvortex

- **What You See:** On a $2\times 2$ square (`square:2`) or a 5-magnet circular ring (`ring:5`), running **Sweep** finds a single, unmistakable ground state: the arrows chase each other nose-to-tail around the perimeter in a closed clockwise or counter-clockwise loop. In **Analyze** mode, **Compute modes** shows all four bars **green** above the midline, and the **Coupling matrix** lights up with red nearest-neighbor lines around the loop.
- **Exact Parameter Recipe (R3):**
  - Geometry: `square:2` ($N=4$) or `ring:5` ($N=5$) · `k = 1.0, I = 1.0`.
  - CLI command: `node tools/cli.mjs landscape --preset ring:5 --starts 100 --basins --random-dirs 8 --seed 101`
- **Quantitative Signature:** `square:2`: `U = -6.7071`, `λ_min = 1.0607`, `|Γ| = 1.000`, `M_net = 0.000`, `p_gs = 100.0%`. `ring:5`: `U = -5.8876`, `λ_min = 1.1859`, `|Γ| = 1.000`, `p_gs = 100.0%`.
- **Why It Happens:** In 2D, aligning magnets nose-to-tail around a closed loop simultaneously satisfies head-to-tail attraction along adjacent edges and antiparallel side-by-side attraction across opposite sides of the plaquette, cancelling the external stray field ($M_{\text{net}} = 0$).
- **Nearby Regimes & Sensitivity:** Expand the square from $2\times 2$ to $3\times 3$ (`square:3`), and a central magnet sits in the middle of the loop with no obvious way to join the swirl—shattering monostability into competing basins (P5).

---

### P5: Frustrated Bistability & Stiffness Inversion

- **What You See:** Build a $3\times 3$ square (`square:3`, $N=9$) and run **Sweep** (`250` starts) followed by **Basins**. Instead of one state, the catalog reveals **two competing stable equilibria**:
  - **`#1` (Ground State, `~65–68%` basin share):** Antiparallel columns/stripes with near-zero circulation (`|Γ| = 0.00`). Look closely at its **Eigen-spectrum**—its leftmost green bar is *tiny* ($\omega_0 = 0.147$, $\lambda_{\min} = 0.0215$), signaling a super-soft collective wobble!
  - **`#2` (Metastable Vortex, `~32–35%` basin share):** A swirling microvortex around the perimeter (`|Γ| = 0.975`) with slightly higher energy (`-16.366` vs. `-16.509`)—yet its softest mode is **$4\times$ stiffer** ($\lambda_{\min} = 0.0851$, $\omega_0 = 0.292$)!
- **Exact Parameter Recipe (R5):**
  - Geometry: `square:3` ($N=9$) · `k = 1.0, I = 1.0`, `Random starts = 250`, `Random directions = 12`.
  - CLI command: `node tools/cli.mjs landscape --preset square:3 --starts 250 --basins --random-dirs 12 --seed 101`
- **Quantitative Signature:** `#1`: `U = -16.5086`, `λ_min = 0.0215`, `p = 65.0%` (`67.6%` 3-seed mean), `orbit = 4`, `nonMonotoneRays = 5`. `#2`: `U = -16.3658`, `λ_min = 0.0851`, `p = 35.0%` (`32.4%` 3-seed mean), `orbit = 8`, `nonMonotoneRays = 6`.
- **Why It Happens:** Open boundaries lift the infinite-lattice continuous microvortex degeneracy into two shallow, nearly degenerate valleys. State `#1` sits in a wide, gently sloped bowl (huge global basin, tiny local curvature), whereas `#2` sits in a steeper, narrower pocket—directly demonstrating why local linear stiffness ($\lambda_{\min}$) cannot predict global basin share ($\hat{p}$).
- **Nearby Regimes & Sensitivity:** Delete just the single center magnet (`vac=4`), and the landscape explodes from 2 states to **4 distinct stable states** (P6).

---

### P6: Vacancy-Induced 4-State Landscape

- **What You See:** Take the $3\times 3$ square and click the center magnet (`[0, 0]`) in **Draw** mode to delete it, leaving an 8-magnet hollow frame (`square:3:vac=4`). Run **Sweep** (`250` starts) and **Basins** (`12` dirs). The catalog jumps to **4 distinct stable states**, and the **Transitions** graph blooms into a 12-edge web of amber (low-barrier) and violet (high-barrier) arrows! Even more startling: the deep, ultra-stiff closed-loop ground state **`#1`** (`U = -15.333`, $\lambda_{\min} = 2.800$, `|Γ| = 1.00`) captures only **`~31%`** of random starts, losing decisively to the $5.5\times$ softer metastable state **`#2`** (`U = -12.122`, $\lambda_{\min} = 0.511$, **`~45–49%`** basin share)!
- **Exact Parameter Recipe (R6):**
  - Geometry: `square:3:vac=4` ($N=8$) · `k = 1.0, I = 1.0`, `Random starts = 250`, `Random directions = 12`.
  - CLI command: `node tools/cli.mjs landscape --preset square:3:vac=4 --starts 250 --basins --random-dirs 12 --seed 101`
- **Quantitative Signature:** 4 stable states, 12 transition edges, basin entropy $H_{\text{basin}} = 1.20$:
  - `#1`: `U = -15.3330`, `λ_min = 2.7995`, `p = 31.7%`, `orbit = 2`, `|Γ| = 1.00`.
  - `#2`: `U = -12.1223`, `λ_min = 0.5108`, `p = 49.4%`, `orbit = 8`, `M_net = 0.54`.
  - `#3`: `U = -11.8145`, `λ_min = 0.7006`, `p = 11.9%`, `orbit = 4`, `M_net = 0.70`.
  - `#4`: `U = -9.6108`, `λ_min = 0.3003`, `p = 7.0%`, `orbit = 2`.
- **Why It Happens:** Removing the center magnet removes the central anchor that locked the rows together, creating a ring-like perimeter where partial flux reversals (`#2`, `#3`, `#4`) become locally self-supporting. State `#2` has an 8-fold symmetry orbit (`orbit = 8`) compared to `#1`'s 2-fold clockwise/counter-clockwise orbit (`orbit = 2`), giving `#2` four times as many symmetry-equivalent valleys to catch random initializations!
- **Nearby Regimes & Sensitivity:** Removing a *corner* magnet (`square:3:vac=0`) instead of the center produces only 2 states—though stiffness inversion still holds (`#1` at $\lambda_{\min} = 1.15$ loses `42%` to `58%` against softer `#2` at $\lambda_{\min} = 0.16$).

---

### P7: Verlet Blow-Up vs. Variational Rescue

- **What You See:** Put a $2\times 2$ square (`square:2`) into **Simulate** mode with high coupling (`Coupling k = 10.0`), very light disks (`Inertia I = 0.1`), zero friction (`Damping γ = 0.00`), and a coarse timestep (`Timestep h = 0.080`). With **Integrator** set to **Störmer–Verlet**, press **▶ Play**: within 2 seconds, the magnets spin into a violent blur and `E` and `ΔE/E₀` skyrocket into the thousands! Now click **Reset**, switch **Integrator** to **Variational (Newton)**, and press **▶ Play** again: the exact same stiff magnets dance briskly and smoothly with `E` staying bounded indefinitely.
- **Exact Parameter Recipe (R7):**
  - Geometry: `square:2` ($N=4$) · `k = 10.0`, `I = 0.1`, `γ = 0.00`, `h = 0.080`, `seed = 7`.
  - CLI command: `node tools/cli.mjs run --preset square:2 --k 10 --I 0.1 --h 0.08 --integrator verlet --steps 500 --init random --seed 7` (repeat with `--integrator variational`).
- **Quantitative Signature:**
  - `verlet`: `E0 = 9.38 → Ef = 22,548.2`, `maxAbsDE = 2597.9` (exponential numerical instability).
  - `variational`: `E0 = 9.38 → Ef = 21.18`, `maxAbsDE = 2.44`, `maxNewtonIters = 7`, `newtonFailures = 0`.
- **Why It Happens:** Explicit Störmer–Verlet is linearly stable only when $h\,\omega_{\max} < 2$. Raising $k/I$ by $100\times$ multiplies $\omega_{\max}$ by $10\times$, pushing $h = 0.08$ past the stability cliff. The implicit-midpoint **Variational (Newton)** integrator is A-stable for linear oscillations, so it remains bounded well beyond Verlet's stability ceiling.
- **Nearby Regimes & Sensitivity:** Lower `h` from `0.080` back to `0.020` and Störmer–Verlet immediately recovers crisp energy conservation.

---

## 3. Unified Picture: How the Regimes Connect

```mermaid
flowchart TD
    P1["P1: 2-Magnet Dimer<br/>Conservative Dance (γ=0)"] -->|"Add 2 magnets in a line"| P2["P2: 1D Ferromagnetic Chain<br/>Monostable, Zero Frustration"]
    P2 -->|"Fold into 2×2 square<br/>(uniform θ=0 + Relax)"| P3["P3: Symmetry-Trapped Saddle<br/>Red unstable mode ω₀ < 0"]
    P3 -->|"Break symmetry (1° nudge)"| P4["P4: 2×2 Microvortex<br/>Monostable Flux Loop (|Γ|=1)"]
    P4 -->|"Crank k=10, I=0.1, h=0.08"| P7["P7: Verlet Blow-Up<br/>vs. Variational Rescue"]
    P4 -->|"Grow to 3×3 square"| P5["P5: Frustrated Bistability<br/>Soft GS (68%) vs. 4× Stiffer #2"]
    P5 -->|"Delete center magnet"| P6["P6: Vacancy 4-State Landscape<br/>Stiffest Vortex Loses to 5.5× Softer #2"]
```

### Three Deepest Takeaways

1. **Geometry creates frustration:** The exact same dipole–dipole law produces a trivial ferromagnetic arrow in 1D (`rect:4x1`), a closed flux vortex in $2\times 2$, and competing multistable valleys in $3\times 3$ and vacancy-defected clusters.
1. **Local stiffness $\neq$ global stability:** In frustrated clusters (`square:3`, `square:3:vac=4`), the state with the stiffest local curvature ($\lambda_{\min}$) repeatedly loses global basin share ($\hat{p}$) to a softer competitor with a wider watershed or larger symmetry orbit.
1. **Physics and numerics interact:** Exact symmetries can trap gradient descent on a saddle point (P3), and explicit symplectic integrators still obey a hard step-size cliff $h\omega_{\max} < 2$ that implicit variational methods overcome (P7).
