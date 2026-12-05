# Magnet Lattice: Educational Video & Walkthrough Series Plan

> **Purpose:** Complete 5-episode curriculum, technical harness architecture, and beat-by-beat storyboard for the automated Playwright narrated video and illustrated HTML walkthrough series (`demo/series/index.html`).

---

## 1. Series Overview & Learning Arc

- **Target Audience:** Curious learners, physics/engineering students, and makers exploring classical dipole–dipole physics, normal modes, energy landscapes, and symplectic integration.
- **Episode Count & Runtime:** **5 episodes**, ~60–90 seconds each (~6–7 minutes total runtime).
- **Curriculum Arc:** Starts with the simplest 2-magnet dimer and energy conservation (Ep 1), moves to 1D vs. 2D topology and the symmetry-trapped saddle (Ep 2), uncovers geometric frustration and stiffness inversion in $3\times 3$ (Ep 3), discovers defect-induced multistability and transition graphs in a hollow $3\times 3$ ring (Ep 4), and closes with the numerical stability cliff comparing Verlet vs. Variational integrators (Ep 5).

| Episode | Slug & Title | Learning Objective | Phenomena | Confirmed Parameter Settings | Reader Lab | Target Duration |
| :---: | :--- | :--- | :---: | :--- | :---: | :---: |
| **1** | `01-dimer-and-conservation`<br/>**Two Magnets, One Conservation Law** | Understand dipole torque, symplectic energy conservation, non-conserved `L`, and viscous damping. | P1 | Default 2-magnet dimer (`[-1,0]` at `0.6`, `[1,0]` at `π-0.6`), `k=1, I=1, γ=0 → 0.25, h=0.02`, `verlet` | [Exp 1](04-ui-experiments.md#experiment-1-the-symplectic-dimer-dance) | ~65 s |
| **2** | `02-saddle-and-vortex`<br/>**Chains, Vortices & the Symmetry-Trapped Saddle** | Contrast 1D ferromagnetic alignment vs. 2D flux closure, catch an index-1 saddle, and inspect normal modes. | P2, P3, P4 | `rect:4x1` (`sweep 100`), `square:2` uniform $\theta=0$ (`relax` → saddle `ω₀=-1.328`), then broken symmetry → microvortex (`U=-6.707`) | [Exp 2](04-ui-experiments.md#experiment-2-chains-vs-loops-and-the-symmetry-trapped-saddle) & [Exp 3](04-ui-experiments.md#experiment-3-normal-modes-and-coupling-lines-on-a-microvortex) | ~85 s |
| **3** | `03-frustrated-bistability`<br/>**3×3 Geometric Frustration & Stiffness Inversion** | Discover multistability on `square:3` and see why the $4\times$ softer ground state wins twice the basin share. | P5 | `square:3` ($N=9$), `k=1, I=1`, `Sweep` (`starts=200`), `Basins` (`dirs=8`), compare `#1` (`ω₀=0.147`) vs. `#2` (`ω₀=0.292`) | [Exp 4](04-ui-experiments.md#experiment-4-3x3-frustration-stiffness-inversion-and-damping) | ~80 s |
| **4** | `04-vacancy-landscape`<br/>**Punching a Hole: The Vacancy Landscape** | See how deleting one center magnet doubles the landscape to 4 states and builds a rich transition graph. | P6 | `square:3:vac=4` ($N=8$), `k=1, I=1`, `Sweep` (`starts=200`), `Basins` (`dirs=8`), inspect `#1`–`#4` and `#graph` | [Exp 5](04-ui-experiments.md#experiment-5-punching-a-hole-vacancy-induced-multistability) | ~80 s |
| **5** | `05-symplectic-cliff`<br/>**Breaking the Integrator: Verlet vs. Variational** | Witness Verlet's $h\omega_{\max} < 2$ stability cliff live and see the Variational (Newton) integrator rescue it. | P7 | `square:2` ($N=4$, `seed=7` angles), `k=10, I=0.1, γ=0, h=0.08`, `verlet` vs. `variational` | [Exp 6](04-ui-experiments.md#experiment-6-breaking-the-integrator-verlet-vs-variational) | ~70 s |

---

## 2. Technical Harness Plan

- **Local App Server:** `e2e/fixtures/demoHarness.ts` spawns an isolated Node `http.createServer` serving `experiments/magnet-lattice/` on `127.0.0.1:0` (ephemeral port, `Cache-Control: no-store`).
- **Deterministic Seeding & Clean State:**
  - Before navigation, each episode injects a `page.addInitScript()` that clears `localStorage` (`magnet-lattice/v1`) so previous sessions never leak in, and replaces `Math.random` with a deterministic `mulberry32(seed)` PRNG (`seed = 101` by default) so browser **Sweep** and **Basins** produce identical catalogs, basin shares, and transition graphs across every run!
  - Layouts are loaded cleanly via the app's native JSON import (`window.__ml.importDoc(...)` or clicking **Import**) and interacted with via visible cursor glides (`demoClick`, `demoSetRange`, `demoSelect`).
- **Recording Stack:** Canonical `playwright-demo-series` templates (`playwright.config.ts`, `narrator.ts`, `demoReport.ts`, `buildSeriesIndex.ts`, `fixtures/uiMotion.ts`, `fixtures/splash.ts`, `demo/demo.css`).
- **Viewport & Output:** `1440×1000`, `workers: 1`, auto-detected TTS provider (with SHA-256 disk cache in `e2e/.tts-cache/`), H.264/AAC MP4 with embedded `mov_text` subtitles + `.srt` + `.vtt` + clean PNG screenshots.

---

## 3. Episode-by-Episode Storyboards

### Episode 1: Two Magnets, One Conservation Law

- **Slug:** `01-dimer-and-conservation`
- **Intro Splash:** `badge: "Episode 1"`, `title: "Two Magnets, One Conservation Law"`, `subtitle: "Symplectic energy conservation, broken angular momentum, and viscous damping"`, `commands: ["Simulate", "γ = 0.00 → 0.25", "Experiment 1"]`

| Beat | Delivery | Narration Cue | UI Action | Settle / Wait | Screenshot (`demo.capture`) |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 1.1 | `say()` | Welcome to Magnet Lattice, a physics lab of freely rotating magnetic disks pinned to a 2D grid. Let's start with just two magnets. | Open app on default 2-magnet layout in **Draw** mode. | Wait for canvas render. | `01-draw-dimer` — Default two-magnet dimer in Draw mode |
| 1.2 | `speakDuring()` | Switching to Simulate mode with zero damping, pressing Play sets both dipoles swinging in an endless coupled dance. | Click **Simulate** tab, click **▶ Play**, let oscillate for ~2.5 s. | Live integration (`h=0.02`, `γ=0`). | `02-conservative-dance` — Undamped symplectic oscillation (`γ = 0.00`) |
| 1.3 | `say()` | Watch the Diagnostics panel: kinetic energy T and potential energy U trade back and forth, total energy E stays rock-steady, yet angular momentum L oscillates because the fixed pegs push back. | Hold while simulation runs so viewer watches `E`, `T`, `U`, `L`, `ΔE/E₀`. | Live integration. | `03-diagnostics-readout` — Stable `E` alongside oscillating `L` |
| 1.4 | `speakDuring()` | Now turn Damping gamma up to zero point two five. Friction drains kinetic energy monotonically until both magnets lock head-to-tail at negative potential energy. | Set `#gamma` to `0.25`, let settle ~3 s. | Wait until `T < 0.01`. | `04-damped-head-to-tail` — Damped settling into head-to-tail equilibrium |
| 1.5 | `say()` | Try Experiment 1 in the hands-on guide to test how Inertia I changes the swing period. | Hold settled state. | — | — |

- **Reader Callout:** [Experiment 1: The Symplectic Dimer Dance](04-ui-experiments.md#experiment-1-the-symplectic-dimer-dance)

---

### Episode 2: Chains, Vortices & the Symmetry-Trapped Saddle

- **Slug:** `02-saddle-and-vortex`
- **Intro Splash:** `badge: "Episode 2"`, `title: "Chains, Vortices & the Symmetry-Trapped Saddle"`, `subtitle: "1D alignment, 2D flux closure, and catching gradient descent on a mountain pass"`, `commands: ["rect:4x1", "square:2", "Compute modes"]`

| Beat | Delivery | Narration Cue | UI Action | Settle / Wait | Screenshot (`demo.capture`) |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 2.1 | `speakDuring()` | Put four magnets in a straight horizontal line and run Sweep in Analyze mode. Every random start collapses into one ferromagnetic head-to-tail chain. | Load `rect:4x1`, click **Analyze**, set `#sweep-starts` = `100`, click **Sweep**, click `#1`. | Wait for sweep completion. | `01-chain-ground-state` — 1D ferromagnetic chain (`U = -6.574`) |
| 2.2 | `speakDuring()` | Now rearrange those same four magnets into a two-by-two square, all pointing right, and click Relax followed by Compute modes. | Load uniform `square:2` ($\theta=0$), click **Relax to equilibrium**, click **Compute modes**. | Wait for `#heatmap-wrap.show`. | `02-symmetry-saddle` — Symmetry-trapped saddle (`ω₀ = -1.328`, red bar) |
| 2.3 | `speakDuring()` | Look at the bright red bar below the midline in the eigen-spectrum. Perfect mirror symmetry trapped gradient descent on an unstable saddle point—animating Mode zero shows how it wants to fold. | Click **Animate mode** on Mode 0, hold ~2 s. | Mode animation active. | `03-unstable-mode-anim` — Animating the unstable scissoring mode |
| 2.4 | `speakDuring()` | Stop the animation and run Sweep with random starts to break symmetry. Immediately all four magnets lock into a closed flux-loop microvortex, and every spectrum bar turns green. | Click **Animate mode** (off), click **Sweep**, click `#1`, click **Compute modes**, toggle **Animate mode** on Mode 0. | Wait for sweep + modes. | `04-microvortex-modes` — Stable 2×2 microvortex (`U = -6.707`, all green modes) |
| 2.5 | `say()` | Explore all four resonant modes and coupling lines yourself in Experiments 2 and 3. | Hold mode preview. | — | — |

- **Reader Callout:** [Experiment 2](04-ui-experiments.md#experiment-2-chains-vs-loops-and-the-symmetry-trapped-saddle) & [Experiment 3](04-ui-experiments.md#experiment-3-normal-modes-and-coupling-lines-on-a-microvortex)

---

### Episode 3: 3×3 Geometric Frustration & Stiffness Inversion

- **Slug:** `03-frustrated-bistability`
- **Intro Splash:** `badge: "Episode 3"`, `title: "3×3 Frustration & Stiffness Inversion"`, `subtitle: "When a 4× softer ground state captures twice as much configuration space"`, `commands: ["square:3", "Sweep 200", "Basins"]`

| Beat | Delivery | Narration Cue | UI Action | Settle / Wait | Screenshot (`demo.capture`) |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 3.1 | `speakDuring()` | Expand the grid to a three-by-three square of nine magnets and run Sweep. Adding a center magnet frustrates the flux loop, splitting the landscape into two competing stable states. | Load `square:3`, click **Analyze**, set `#sweep-starts` = `200`, click **Sweep**. | Wait for sweep completion. | `01-sq3-catalog` — Two competing equilibria on `square:3` |
| 3.2 | `speakDuring()` | State one, the striped ground state, captures about two-thirds of random starts—yet look at its eigen-spectrum: Mode zero is razor-soft at omega zero point one five. | Click `#1`, click **Compute modes**, click **Animate mode**. | Wait for mode render. | `02-sq3-soft-gs` — Soft ground state `#1` (`ω₀ = 0.147`, `~65–68%` share) |
| 3.3 | `speakDuring()` | Now click State two, the swirling metastable vortex. Its softest mode is four times stiffer in curvature, yet it captures only about a third of random starts. | Stop anim, click `#2`, click **Compute modes**. | Wait for mode render. | `03-sq3-stiff-metastable` — 4× stiffer metastable `#2` (`ω₀ = 0.292`, `~32–35%` share) |
| 3.4 | `speakDuring()` | Running Basins maps the transition graph connecting both valleys—proving that local linear stiffness does not determine global basin stability. | Set `#basin-dirs` = `8`, click **Basins**. | Wait for `basinJob === null`. | `04-sq3-transitions` — Inter-basin transition graph for `square:3` |
| 3.5 | `say()` | Try kicking State two across the barrier by hand in Experiment 4. | Hold transition graph. | — | — |

- **Reader Callout:** [Experiment 4: 3×3 Frustration, Stiffness Inversion, and Damping](04-ui-experiments.md#experiment-4-3x3-frustration-stiffness-inversion-and-damping)

---

### Episode 4: Punching a Hole — The Vacancy Landscape

- **Slug:** `04-vacancy-landscape`
- **Intro Splash:** `badge: "Episode 4"`, `title: "Punching a Hole: The Vacancy Landscape"`, `subtitle: "How deleting one center magnet doubles the landscape to 4 states"`, `commands: ["square:3:vac=4", "4 States", "Transitions"]`

| Beat | Delivery | Narration Cue | UI Action | Settle / Wait | Screenshot (`demo.capture`) |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 4.1 | `speakDuring()` | What happens if we remove just the single center magnet from our three-by-three square? Fewer magnets might sound simpler—let's run Sweep and see. | Load `square:3:vac=4` ($N=8$), click **Analyze**, set `#sweep-starts` = `200`, click **Sweep**. | Wait for sweep completion. | `01-vac4-catalog` — 4 stable states emerge after removing the center magnet |
| 4.2 | `speakDuring()` | Instead of getting simpler, the landscape doubles from two states to four! State one is an ultra-stiff closed flux loop—the stiffest equilibrium in our entire study—yet it wins less than a third of random starts. | Click `#1`, click **Compute modes**. | Wait for modes render. | `02-vac4-stiff-vortex` — Stiffest vortex `#1` (`λ_min = 2.80`, `~31%` share) |
| 4.3 | `speakDuring()` | Click State two: it is five-and-a-half times softer and higher in energy, yet its eight-fold symmetry orbit captures nearly half of configuration space! | Click `#2`, click **Compute modes**. | Wait for modes render. | `03-vac4-dominant-soft` — Softer `#2` dominates basin share (`~45–49%`) |
| 4.4 | `speakDuring()` | Clicking Basins reveals a rich four-node transition web, with amber low-barrier arrows cascading from higher-energy states three and four down toward the vortex. | Set `#basin-dirs` = `8`, click **Basins**, click `#3` then `#4` briefly. | Wait for `basinJob === null`. | `04-vac4-transition-graph` — 4-state transition graph for `square:3:vac=4` |
| 4.5 | `say()` | Compare a center vacancy against a corner vacancy in Experiment 5. | Hold graph. | — | — |

- **Reader Callout:** [Experiment 5: Punching a Hole — Vacancy-Induced Multistability](04-ui-experiments.md#experiment-5-punching-a-hole-vacancy-induced-multistability)

---

### Episode 5: Breaking the Integrator — Verlet vs. Variational

- **Slug:** `05-symplectic-cliff`
- **Intro Splash:** `badge: "Episode 5"`, `title: "Breaking the Integrator: Verlet vs. Variational"`, `subtitle: "Crossing Störmer–Verlet's stability cliff and rescuing dynamics with implicit midpoint"`, `commands: ["k=10, I=0.1", "h = 0.080", "Variational"]`

| Beat | Delivery | Narration Cue | UI Action | Settle / Wait | Screenshot (`demo.capture`) |
| :---: | :---: | :--- | :--- | :--- | :--- |
| 5.1 | `speakDuring()` | Every explicit integrator has a speed limit. On a two-by-two square in Simulate mode, let's crank Coupling k to ten, drop Inertia I to zero point one, and raise Timestep h to zero point zero eight. | Load `square:2` (`seed=7` initial angles), click **Simulate**, set `k=10`, `I=0.1`, `γ=0`, `h=0.08`, `integrator=verlet`. | Ready state. | `01-stiff-setup` — Stiff `square:2` setup (`k=10, I=0.1, h=0.08`) |
| 5.2 | `speakDuring()` | With Störmer–Verlet selected, press Play. Because h times omega max exceeds two, discrete energy explodes into the thousands and the magnets spin into a numerical blur! | Click **▶ Play**, wait ~2.5 s, click **⏸ Pause**. | Observe `E > 100`. | `02-verlet-blowup` — Störmer–Verlet numerical blow-up (`E` skyrockets) |
| 5.3 | `speakDuring()` | Now click Reset to restore the exact same starting angles, switch Integrator to Variational Newton, and press Play again. | Click **Reset**, select `variational` in `#integrator`, click **▶ Play**, wait ~3 s. | Observe bounded `E`. | `03-variational-rescue` — Variational (Newton) stays smoothly bounded at `h=0.08` |
| 5.4 | `say()` | Because the implicit-midpoint variational method is A-stable, it sails right past Verlet's stability cliff with zero Newton failures. Try finding the exact cliff yourself in Experiment 6! | Hold smooth variational motion. | — | — |

- **Reader Callout:** [Experiment 6: Breaking the Integrator — Verlet vs. Variational](04-ui-experiments.md#experiment-6-breaking-the-integrator-verlet-vs-variational)
