import { expect, test } from "@playwright/test";
import {
  demoClick,
  demoSetInput,
  ensureControlVisible,
  installDemoCursor,
  installDeterministicEnv,
  openSettings,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForAppReady,
  waitForRender,
  type EpisodeHandle,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to Magnet Lattice, a physics lab of freely rotating magnetic disks pinned to a 2D grid. Let's start with just two magnets.",
  play:
    "Switching to Simulate mode with zero damping, pressing Play sets both dipoles swinging in an endless coupled dance.",
  diagnostics:
    "Watch the Diagnostics panel: kinetic energy T and potential energy U trade back and forth, total energy E stays rock-steady, yet angular momentum L oscillates because the fixed pegs push back.",
  damp:
    "Now turn Damping gamma up to zero point two five. Friction drains kinetic energy monotonically until both magnets lock head-to-tail at negative potential energy.",
  outro:
    "Try Experiment 1 in the hands-on guide to test how Inertia I changes the swing period.",
} as const;

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 1: Two Magnets, One Conservation Law", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "01-dimer-and-conservation",
      title: "Episode 1 — Two Magnets, One Conservation Law",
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

  test("Two-magnet dimer conservation and damping", async ({ page }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installDeterministicEnv(page, 101);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 1",
      title: "Two Magnets, One Conservation Law",
      subtitle:
        "Symplectic energy conservation, broken angular momentum, and viscous damping",
      commands: ["Simulate", "γ = 0.00 → 0.25", "Experiment 1"],
    });

    await page.goto(url);
    await waitForAppReady(page);
    await expect(page.locator("#telemetry")).toContainText("2 magnets");
    await expect(page.locator("#count")).toHaveText("2");
    await installDemoCursor(page, paced);
    await waitForRender(page);

    demo.startSection(
      "Default 2-Magnet Dimer",
      "The app opens with two magnets tilted slightly away from head-to-tail alignment.",
    );
    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-draw-dimer",
      "Default two-magnet dimer in Draw mode (N = 2).",
    );

    demo.startSection(
      "Undamped Symplectic Oscillation",
      "At γ = 0.00, Störmer–Verlet conserves total energy E without long-term drift while L oscillates.",
    );
    await narrator.speakDuring(page, NARRATION.play, async () => {
      await demoClick(page, page.locator('button[data-mode="sim"]'), paced);
      await demoClick(page, page.locator("#play"), paced);
      await page.waitForTimeout(paced ? 2200 : 400);
    });
    await demo.capture(
      page,
      "02-conservative-dance",
      "Undamped symplectic oscillation (k = 1.0, I = 1.0, γ = 0.00, h = 0.020).",
    );

    await narrator.speakDuring(page, NARRATION.diagnostics, async () => {
      await openSettings(page, paced, { dock: true });
      await ensureControlVisible(page, page.locator("#E-val"), paced, { dock: true });
      await page.waitForTimeout(paced ? 1200 : 250);
    });
    await demo.capture(
      page,
      "03-diagnostics-readout",
      "Diagnostics panel: E stays bounded while T, U, and spin angular momentum L oscillate.",
    );

    demo.startSection(
      "Damped Settling to Head-to-Tail Equilibrium",
      "Raising viscous damping γ to 0.25 drains kinetic energy until the pair locks head-to-tail.",
    );
    await narrator.speakDuring(page, NARRATION.damp, async () => {
      await demoSetInput(page, page.locator("#gamma"), 0.25, paced);
      await page.waitForTimeout(paced ? 3000 : 800);
    });
    await demo.capture(
      page,
      "04-damped-head-to-tail",
      "With γ = 0.25, both magnets settle head-to-tail at negative potential energy U < 0.",
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
