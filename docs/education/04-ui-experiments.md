# Magnet Lattice: Hands-On UI Experiments

> **Purpose:** Six guided, **Predict → Observe → Explain → Go Further** mini-labs you can run right now in your browser—ordered from a 2-magnet warmup to multistable energy landscapes and numerical stability cliffs. Need a refresher on the visuals or math? See [01-background.md](01-background.md) and the [Mathematical Glossary](../../../../glossary/index.html).

---

## 1. Getting Started in the UI

### Launching the App

From `experiments/magnet-lattice/`, start a local static server and open `http://localhost:8000` in your browser:

```bash
cd experiments/magnet-lattice
python3 -m http.server 8000
```

### Essential Controls at a Glance

- **Floating HUD bar:** Switch modes with **Draw** (place/delete/aim magnets), **Simulate** (real-time physics), and **Analyze** (equilibria, normal modes, sweeps, and transition graphs); control playback with **▶ Play** (`Space`), **⏭ Step**, and **↺ Reset**; open or close the centralized control drawer with **⚙ Settings** (`S` or `,`, dockable to the right with `◧`).
- **Settings popup tabs:** Inside **⚙ Settings**, controls are organized into **Draw**, **Simulate**, **Analyze**, **Visuals** (**⌖ Reset view** and **Color Theme**), and **About**, with footer actions for **⚙ Grid & Dipole…**, **↺ Defaults**, **🔗 Share**, and **{ } JSON**.
- **Canvas controls:** In **Draw** mode, click an empty grid dot to place a magnet, click an existing magnet to delete it, or drag a magnet to rotate its red North arrow (hold `Shift` to snap to $15^\circ$). Right-drag to pan, scroll to zoom, press `0` (or open **⚙ Settings → Visuals → ⌖ Reset view**) to recenter.
- **Persistence note:** The app automatically saves your lattice in browser `localStorage`. To start completely fresh at any time, open **⚙ Settings → Draw → Clear all** (or **⚙ Settings → ⚙ Grid & Dipole… → Forget saved state & reload**).
- **Reproducibility note:** **Simulate** mode is 100% deterministic for a given starting layout and slider settings. In **Analyze** mode, **Sweep** and **Basins** use browser `Math.random()`, so exact hit percentages vary by $\pm 3\%$ from run to run.

---

## 2. Guided Experiments

### Experiment 1: The Symplectic Dimer Dance

- **Difficulty:** Introductory · **Estimated Time:** 3 min · **Phenomenon:** [P1](03-phenomena-catalog.md#p1-symplectic-dimer-dance) · **Video:** [Episode 1](05-series-plan.md#episode-1-two-magnets-one-conservation-law)
- **Goal:** Observe conservative energy exchange and discover why total spin angular momentum `L` is *not* conserved even with zero friction.

**Starting Setup:**

1. Open **⚙ Settings → ⚙ Grid & Dipole… → Forget saved state & reload** (or in **Draw** mode, place two magnets at `[-1, 0]` and `[1, 0]` tilted away from each other).
1. Switch to **Simulate** mode, open **⚙ Settings → Simulate → Dynamics Parameters**, and verify: **Coupling k** = `1.0`, **Inertia I** = `1.0`, **Damping γ** = `0.00`, **Timestep h** = `0.020`, **Integrator** = `Störmer–Verlet`.

**Before You Run (Predict):**

1. With **Damping γ** = `0.00`, will the magnets ever slow down and stop, or will they swing forever?
1. Since there is no friction, will the total angular momentum readout `L` stay fixed at `0`?

**Steps:**

1. Press HUD **▶ Play** (or hit `Space`) and watch the two magnets alongside **⚙ Settings → Simulate → Diagnostics** for ~10 seconds.
1. Watch `T`, `U`, `E`, `L`, and `ΔE/E₀` simultaneously.
1. While it is running, drag **Damping γ** up to `0.25` and watch for another ~8 seconds.

**What to Observe:**

- At `γ = 0.00`, `T` and `U` swing continuously in opposite directions while `E` stays frozen to 3–4 digits (`ΔE/E₀` oscillates around `10⁻⁴` with no upward drift).
- Surprisingly, `L` swings positive and negative instead of staying at `0`!
- As soon as you raise `γ` to `0.25`, `E` drops monotonically and both magnets settle smoothly head-to-tail (`→ →`), with `U < 0` and `T → 0`.

**What Just Happened (Explain):**

Störmer–Verlet is a *symplectic* integrator, so at `γ = 0` it conserves total energy without long-term drift. Spin angular momentum `L` is *not* conserved because the magnets are pinned to fixed pegs—the magnetic torque twists the rigid pegboard, which pushes back! Adding damping `γ > 0` drains kinetic energy until the pair reaches its lowest-energy head-to-tail valley.

**Try This Next (Go Further):**

- Click **Reset**, drag one magnet with your mouse *while the simulation is running*, and notice how grabbing injects energy into the system.
- Raise **Inertia I** from `1.0` to `4.0`—verify that the oscillation period doubles ($\omega \propto 1/\sqrt{I}$).

---

### Experiment 2: Chains vs. Loops, and the Symmetry-Trapped Saddle

- **Difficulty:** Introductory · **Estimated Time:** 5 min · **Phenomena:** [P2](03-phenomena-catalog.md#p2-ferromagnetic-1d-chain), [P3](03-phenomena-catalog.md#p3-symmetry-trapped-saddle-point), [P4](03-phenomena-catalog.md#p4-closed-flux-loop-microvortex) · **Video:** [Episode 2](05-series-plan.md#episode-2-chains-vortices-and-the-symmetry-trapped-saddle)
- **Goal:** Contrast 1D head-to-tail alignment against 2D flux closure, and catch gradient descent getting trapped on an unstable saddle point.

**Starting Setup:**

1. Switch to **Draw** mode and open **⚙ Settings → Draw → Clear all**.
1. Click 4 grid cells in a horizontal row: `[-2, 0]`, `[-1, 0]`, `[0, 0]`, `[1, 0]`.

**Before You Run (Predict):**

1. When you sweep random starts on a 4-magnet row, how many distinct stable patterns will exist?
1. Now suppose you rearrange those same 4 magnets into a $2\times 2$ square, all initially pointing right ($\theta = 0$), and click **Relax to equilibrium**. Will they collapse into a circular loop?

**Steps:**

1. Switch to **Analyze**, open **⚙ Settings → Analyze → Stable states**, set **Random starts** to `100`, and click **Sweep**. Note the catalog count and pattern (all arrows pointing head-to-tail).
1. Switch back to **Draw**, click **Clear all**, and click 4 cells in a $2\times 2$ square (`[-1,-1]`, `[0,-1]`, `[-1,0]`, `[0,0]`)—do **not** rotate any of them (leave all at $\theta = 0$).
1. Switch to **Analyze**, open **Normal Modes**, click **Relax to equilibrium**, and then click **Compute modes**.
1. Look at the **Eigen-spectrum** bar chart! Click the leftmost (red) bar (`Mode 0`) and click **Animate mode**.
1. Stop the animation, drag any single magnet slightly (even $5^\circ$), and click **Relax to equilibrium** and **Compute modes** again.

**What to Observe:**

- The 4-magnet row (`rect:4x1`) has exactly **1** stable state: all arrows aligned head-to-tail (`U ≈ -6.574`).
- On the uniform $2\times 2$ square, **Relax to equilibrium** stops at a symmetric bow-tie (`U ≈ -2.617`)—and **Eigen-spectrum** displays a **bright red bar below the midline** (`ω = -1.328`), proving it is an **unstable saddle point**!
- Animating Mode 0 shows the exact scissoring motion that wants to fold the square into a loop.
- After nudging one magnet and relaxing again, the square snaps into a closed **microvortex** (`U ≈ -6.707`), and all 4 spectrum bars turn **green**.

**What Just Happened (Explain):**

In 1D, head-to-tail alignment makes every pair happy simultaneously. In a $2\times 2$ square, vertical neighbors prefer to point *opposite* each other, so a closed flux loop wins by more than $4$ energy units. Yet because the uniform $\theta = 0$ start had perfect mirror symmetry, downhill gradient descent had zero sideways force to break symmetry and got stranded on the mountain pass!

**Try This Next (Go Further):**

- Click **Sweep** (`100` starts) on the $2\times 2$ square to confirm that 100% of random starts find the closed microvortex.
- Check the **Coupling matrix** on the microvortex and hover over off-diagonal squares to see which magnet pairs highlight in gold on the canvas.

---

### Experiment 3: Normal Modes and Coupling Lines on a Microvortex

- **Difficulty:** Intermediate · **Estimated Time:** 4 min · **Phenomenon:** [P4](03-phenomena-catalog.md#p4-closed-flux-loop-microvortex) · **Video:** [Episode 2](05-series-plan.md#episode-2-chains-vortices-and-the-symmetry-trapped-saddle)
- **Goal:** Inspect how individual magnets are coupled and visualize all 4 collective resonant vibration shapes of a $2\times 2$ microvortex.

**Starting Setup:**

1. Keep your relaxed $2\times 2$ microvortex from Experiment 2 (or in **Analyze** mode, click **Sweep** and click entry `#1` in the **Stable states** list).
1. Ensure **Show coupling lines (red H_ij>0, blue <0)** is checked.

**Before You Run (Predict):**

1. Which normal mode will have the *lowest* frequency (`Mode 0`): all four magnets rotating in the same direction (uniform swirl), or alternating neighbors twisting against each other?

**Steps:**

1. Click **Compute modes**.
1. Hover your mouse over different cells in the **Coupling matrix** heatmap and watch the gold highlight rings on the main canvas.
1. Click **Animate mode**, then use the **Mode** slider (or press `←` / `→` arrow keys) to step from `Mode 0` through `Mode 3`, reading `ω` for each.

**What to Observe:**

- Red lines connect nearest-neighbor edges around the square ($H_{ij} > 0$), while weaker blue lines appear across the diagonals.
- `Mode 0` (`ω ≈ 1.030`, softest) is a collective breathing/twisting pattern; `Mode 3` (stiffest) forces adjacent dipoles to clash head-on, raising the restoring frequency.
- Green and red arc wedges outside each disk show the exact sign and relative amplitude of each magnet's motion.

**What Just Happened (Explain):**

Any small wobble of the 4-magnet lattice is a superposition of these 4 orthogonal eigenvectors of the Hessian matrix $H$. Modes that twist neighboring dipoles *against* their preferred head-to-tail alignment pay a high curvature penalty (large $\lambda_k$, high $\omega_k$), while cooperative twists cost less energy (small $\omega_k$).

**Try This Next (Go Further):**

- Notice the exact trace identity from `01-background.md`: sum $\omega_k^2$ across all 4 modes—it equals $-2U / I \approx 13.414$!

---

### Experiment 4: 3×3 Frustration, Stiffness Inversion, and Damping

- **Difficulty:** Intermediate · **Estimated Time:** 6 min · **Phenomenon:** [P5](03-phenomena-catalog.md#p5-frustrated-bistability--stiffness-inversion) · **Video:** [Episode 3](05-series-plan.md#episode-3-3x3-geometric-frustration--stiffness-inversion)
- **Goal:** Discover two competing stable states on a $3\times 3$ lattice and verify that the *softer* ground state captures twice as much basin volume as its $4\times$ stiffer rival.

**Starting Setup:**

1. Switch to **Draw** mode, open **⚙ Settings → Draw → Clear all**, and click all 9 cells of a $3\times 3$ square (`x ∈ {-1,0,1}`, `y ∈ {-1,0,1}`).
1. Switch to **Analyze** and open **⚙ Settings → Analyze**: set **Stable states → Random starts** to `250`, and **Transitions & Basins → Random directions** to `12`.

**Before You Run (Predict):**

1. When you click **Sweep**, will the $3\times 3$ square have 1 unique stable state like $2\times 2$, or multiple competing states?
1. Between two stable states, would you guess the *stiffer* one (higher $\lambda_{\min}$) has the larger basin of attraction?

**Steps:**

1. Click **Sweep** and wait ~3 seconds until all 250 starts finish.
1. Click `#1` in the **Stable states** catalog, then click **Compute modes** and note `ω` for `Mode 0`.
1. Click `#2` in the catalog, click **Compute modes**, and compare its `Mode 0` frequency `ω` and its basin hit percentage against `#1`.
1. Click **Basins** and wait ~8 seconds for the **Transitions** graph to appear. Hover over nodes `#1` and `#2` to inspect the transition arrows.

**What to Observe:**

- The catalog finds **2 stable states**:
  - **`#1` (Ground State, `U ≈ -16.51`, `~65–68%` of starts):** Antiparallel columns/stripes with a *tiny* softest mode (`ω₀ ≈ 0.147`, $\lambda_{\min} \approx 0.022$).
  - **`#2` (Metastable Vortex, `U ≈ -16.37`, `~32–35%` of starts):** Swirling outer ring with a center dipole, whose softest mode is **$2\times$ faster in frequency ($4\times$ stiffer in $\lambda_{\min}$)**: `ω₀ ≈ 0.292` ($\lambda_{\min} \approx 0.085$).
- In the **Transitions** graph, arrows connect `#1` and `#2` (plus self-loops representing symmetry flips), and the state detail flags non-monotone (`⚠`) rays!

**What Just Happened (Explain):**

The center magnet breaks the clean flux closure of a $2\times 2$ plaquette, creating geometric frustration and two competing valleys. State `#1` sits in a wide, gently sloped bowl—very soft locally, yet commanding two-thirds of configuration space—proving that local stiffness ($\lambda_{\min}$) does not determine global basin size!

**Try This Next (Go Further):**

- Load `#2` from the catalog, switch to **Simulate**, set **Damping γ** = `0.20`, press **▶ Play**, and drag the center magnet by $180^\circ$ to see if you can manually kick the lattice across the barrier into `#1`!

---

### Experiment 5: Punching a Hole — Vacancy-Induced Multistability

- **Difficulty:** Advanced · **Estimated Time:** 6 min · **Phenomenon:** [P6](03-phenomena-catalog.md#p6-vacancy-induced-4-state-landscape) · **Video:** [Episode 4](05-series-plan.md#episode-4-punching-a-hole-the-vacancy-landscape)
- **Goal:** See how removing a *single* center magnet doubles the number of stable states from 2 to 4 and flips which state dominates basin volume.

**Starting Setup:**

1. Keep your $3\times 3$ square from Experiment 4, switch to **Draw** mode, and click the **center magnet** at `[0, 0]` to delete it (leaving 8 magnets in a hollow square ring).
1. Switch to **Analyze** and open **⚙ Settings → Analyze**: set **Stable states → Random starts** to `250`, and **Transitions & Basins → Random directions** to `12`.

**Before You Run (Predict):**

1. Removing one magnet reduces the system from 9 magnets to 8. Will the landscape become *simpler* (fewer states) or *more complex* (more states)?

**Steps:**

1. Click **Sweep** (~3 seconds) and inspect all **4** discovered states in the **Stable states** catalog by clicking `#1`, `#2`, `#3`, and `#4` one by one.
1. Compare the energy `U`, softest eigenvalue (via **Compute modes**), and random hit percentage of `#1` versus `#2`.
1. Click **Basins** (~10 seconds) and explore the 4-node **Transitions** graph by hovering each node.

**What to Observe:**

- Removing the center magnet **doubles** the catalog from 2 states to **4 stable states**!
- **`#1` (Ground State, `U ≈ -15.33`)** is a razor-clean closed flux loop (`ω₀ ≈ 1.673`, $\lambda_{\min} \approx 2.80$—the stiffest state in the whole exploration!), yet it captures only **`~31%`** of random starts.
- **`#2` (Metastable, `U ≈ -12.12`)** is **$5.5\times$ softer** (`ω₀ ≈ 0.715`, $\lambda_{\min} \approx 0.51$), yet it captures **`~45–49%`** of random starts—beating the ground state!
- The **Transitions** graph shows a rich multi-edge network connecting high-energy `#4` down through `#3` and `#2` toward `#1`.

**What Just Happened (Explain):**

Without the central magnet enforcing global alignment, partial domain walls along the 8-magnet frame become locally stable (`#2`, `#3`, `#4`). Because `#2` has 8 symmetry-equivalent orientations (`orbit = 8`) compared to `#1`'s 2 orientations (clockwise/counter-clockwise, `orbit = 2`), `#2`'s collective watershed covers nearly half of configuration space despite being shallower and much softer.

**Try This Next (Go Further):**

- Put the center magnet back and delete a *corner* magnet (`[-1, -1]`) instead. Run **Sweep**—how many states do you get, and does stiffness inversion still happen?

---

### Experiment 6: Breaking the Integrator — Verlet vs. Variational

- **Difficulty:** Advanced · **Estimated Time:** 4 min · **Phenomenon:** [P7](03-phenomena-catalog.md#p7-verlet-blow-up-vs-variational-rescue) · **Video:** [Episode 5](05-series-plan.md#episode-5-breaking-the-integrator-verlet-vs-variational)
- **Goal:** Push Störmer–Verlet past its exact numerical stability cliff ($h\omega_{\max} > 2$) and watch the implicit-midpoint Variational integrator rescue the exact same simulation.

**Starting Setup:**

1. Switch to **Draw** mode, click **⚙ Settings → Draw → Clear all**, and place a $2\times 2$ square (`[-1,-1]`, `[0,-1]`, `[-1,0]`, `[0,0]`). Drag two of the magnets to tilted, non-aligned angles so the system starts with plenty of potential energy.
1. Switch to **Simulate** mode and open **⚙ Settings → Simulate → Dynamics Parameters**.

**Before You Run (Predict):**

1. If you crank **Coupling k** to `10.0`, drop **Inertia I** to `0.1`, keep **Damping γ** = `0.00`, and raise **Timestep h** to `0.080`, will **Störmer–Verlet** still conserve energy?
1. What will happen when you switch **Integrator** to **Variational (Newton)** at the exact same settings?

**Steps:**

1. Set **Coupling k** = `10.0`, **Inertia I** = `0.1`, **Damping γ** = `0.00`, **Timestep h** = `0.080`, **Integrator** = `Störmer–Verlet`.
1. Press HUD **▶ Play** and watch the canvas and `E` / `ΔE/E₀` (in **Diagnostics**) for ~3 seconds, then press **⏸ Pause**.
1. Click HUD **↺ Reset** to restore the exact same starting angles.
1. Change **Integrator** to `Variational (Newton)` and press **▶ Play** again for ~8 seconds.

**What to Observe:**

- Under **Störmer–Verlet**, the magnets instantly whip into a chaotic blur and total energy `E` explodes into the thousands (`ΔE/E₀` blows up!).
- Under **Variational (Newton)**, the exact same starting layout and timestep `h = 0.080` runs briskly and smoothly with `E` remaining bounded!

**What Just Happened (Explain):**

Explicit Störmer–Verlet is only linearly stable for $h\omega_{\max} < 2$. Increasing $k/I$ by $100\times$ scales the highest resonant frequency $\omega_{\max}$ up by $10\times$, pushing $h = 0.08$ over the cliff where discrete energy grows exponentially. The implicit-midpoint **Variational (Newton)** method solves a nonlinear equation at each step, making it A-stable and immune to this linear blow-up.

**Try This Next (Go Further):**

- Switch back to **Störmer–Verlet**, click **Reset**, and binary-search **Timestep h** downward (`0.060`, `0.040`, `0.020`) to find the exact stability boundary where energy stops blowing up!

---

## 3. Open-Ended Exploration Challenges

1. **Design a Magnetic Memory Bit:** Can you draw a layout of 6–10 magnets in **Draw** mode that has two *deep*, *high-barrier* states (verified in **Transitions**), so that dragging one "write-head" magnet in **Simulate** mode flips the entire lattice cleanly from state A to state B and locks it there?
1. **Off-Grid Rings & Triangles:** Open **⚙ Settings → ⚙ Grid & Dipole…**, uncheck **Snap placement to grid**, and hand-place a 3-magnet equilateral triangle or 5-magnet pentagon. Run **Sweep**—do odd rings still form clean flux loops?
1. **The $4\times 4$ Microvortex Texture:** Build a $4\times 4$ square (`16` magnets) and run **Sweep** (`200` starts). Inspect the ground state (`U ≈ -34.67`)—how does it partition into four smaller $2\times 2$ vortices?

---

## 4. Troubleshooting & UI Tips

- **Canvas looks empty or magnets are off-screen:** Open **⚙ Settings → Visuals → Camera & View → ⌖ Reset view** (or press `0`).
- **Simulation exploded (`NaN` or huge `E`):** Press HUD **⏸ Pause**, click **↺ Reset**, and in **⚙ Settings → Simulate → Dynamics Parameters** either lower **Timestep h** (`0.020` or smaller) or switch **Integrator** to `Variational (Newton)`.
- **Sweep or Basins feels slow:** Keep $N \le 16$ in the browser and **Random starts** at `100–250` with **Random directions** at `8–12`. For larger lattices ($N \ge 20$), use the headless CLI (`node tools/cli.mjs landscape`).
- **Stale layout saved from a previous session:** Open **⚙ Settings → Draw → Clear all** or **⚙ Settings → ⚙ Grid & Dipole… → Forget saved state & reload**.
