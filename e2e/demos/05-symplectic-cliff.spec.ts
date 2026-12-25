import { expect, test } from "@playwright/test";
import {
  buildLatticeDoc,
  demoClick,
  demoSelect,
  demoSetInput,
  ensureControlVisible,
  installDemoCursor,
  installDeterministicEnv,
  loadLattice,
  makeRectMagnets,
  openSettings,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForAppReady,
  waitForRender,
  type EpisodeHandle,
} from "../fixtures/demoHarness";

const NARRATION = {
  setup:
    "Every explicit integrator has a speed limit. On a two-by-two square in Simulate mode, let's crank Coupling k to ten, drop Inertia I to zero point one, and raise Timestep h to zero point zero eight.",
  blowup:
    "With Störmer–Verlet selected, press Play. Because h times omega max exceeds two, discrete energy explodes into the thousands and the magnets spin into a numerical blur!",
  rescue:
    "Now click Reset to restore the exact same starting angles, switch Integrator to Variational Newton, and press Play again.",
  outro:
    "Because the implicit-midpoint variational method is A-stable, it sails right past Verlet's stability cliff with zero Newton failures. Try finding the exact cliff yourself in Experiment 6!",
} as const;

// Seeded tilted 2x2 angles matching high-energy initial condition (E0 ≈ 9.4 at k=10).
const STIFF_THETAS = [0.85, -1.95, 2.4, -0.45];

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 5: Breaking the Integrator — Verlet vs. Variational", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "05-symplectic-cliff",
      title: "Episode 5 — Breaking the Integrator: Verlet vs. Variational",
      narrationLines: Object.values(NARRATION),
    });
  });

  test.afterEach(async ({ page }, testInfo) => {
    rawVideoPath = (await page.video()?.path()) ?? rawVideoPath;
    ep?.demo.endSection(testInfo.title, testInfo.status === "passed");
  });

  test.afterAll(async ({}, testInfo) => {
    await ep?.stopAll(testInfo.status === "passed", rawVideoPath);
  });

  test("Störmer-Verlet numerical blow-up vs. Variational Newton rescue", async ({
    page,
  }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installDeterministicEnv(page, 7);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 5",
      title: "Breaking the Integrator: Verlet vs. Variational",
      subtitle:
        "Crossing Störmer–Verlet's stability cliff and rescuing dynamics with implicit midpoint",
      commands: ["k=10, I=0.1", "h = 0.080", "Variational"],
    });

    await page.goto(url);
    await waitForAppReady(page);
    await installDemoCursor(page, paced);
    await loadLattice(
      page,
      buildLatticeDoc(makeRectMagnets(2, 2, (i) => STIFF_THETAS[i] ?? 0)),
      1.65,
    );

    demo.startSection(
      "Stiff Regime Setup",
      "Configure square:2 at k = 10.0, I = 0.1, γ = 0.00, h = 0.080 with Störmer–Verlet.",
    );
    await narrator.speakDuring(page, NARRATION.setup, async () => {
      await demoClick(page, page.locator('button[data-mode="sim"]'), paced);
      await openSettings(page, paced, { dock: true });
      await demoSetInput(page, page.locator("#k"), 10, paced);
      await demoSetInput(page, page.locator("#I"), 0.1, paced);
      await demoSetInput(page, page.locator("#gamma"), 0, paced);
      await demoSetInput(page, page.locator("#h"), 0.08, paced);
      await demoSelect(page, page.locator("#integrator"), "verlet", paced);
      await waitForRender(page);
    });
    await demo.capture(
      page,
      "01-stiff-setup",
      "Stiff square:2 setup (k = 10.0, I = 0.1, γ = 0.00, h = 0.080, Störmer–Verlet).",
    );

    demo.startSection(
      "Störmer–Verlet Blow-Up",
      "Past h·ω_max > 2, explicit Verlet suffers exponential energy blow-up.",
    );
    await narrator.speakDuring(page, NARRATION.blowup, async () => {
      await demoClick(page, page.locator("#play"), paced);
      await page.waitForTimeout(paced ? 2200 : 800);
      await demoClick(page, page.locator("#play"), paced);
      await ensureControlVisible(page, page.locator("#E-val"), paced, { dock: true });
    });
    const verletE = Number(await page.locator("#E-val").textContent());
    expect(Math.abs(verletE)).toBeGreaterThan(50);
    await demo.capture(
      page,
      "02-verlet-blowup",
      `Störmer–Verlet blows up past h·ω_max = 2 (E skyrockets to ${verletE.toFixed(0)}).`,
    );

    demo.startSection(
      "Variational (Newton) Rescue",
      "Resetting and switching to the A-stable implicit-midpoint integrator keeps E bounded.",
    );
    await narrator.speakDuring(page, NARRATION.rescue, async () => {
      await demoClick(page, page.locator("#reset"), paced);
      await ensureControlVisible(page, page.locator("#integrator"), paced, { dock: true });
      await demoSelect(page, page.locator("#integrator"), "variational", paced);
      await demoClick(page, page.locator("#play"), paced);
      await page.waitForTimeout(paced ? 2600 : 800);
      await ensureControlVisible(page, page.locator("#E-val"), paced, { dock: true });
    });
    const varE = Number(await page.locator("#E-val").textContent());
    expect(Math.abs(varE)).toBeLessThan(50);
    await demo.capture(
      page,
      "03-variational-rescue",
      `Variational (Newton) stays smoothly bounded at h = 0.080 (E = ${varE.toFixed(2)}).`,
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
