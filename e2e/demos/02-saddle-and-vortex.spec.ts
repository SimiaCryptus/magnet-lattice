import { expect, test } from "@playwright/test";
import {
  buildLatticeDoc,
  demoClick,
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
  waitForSweepDone,
  type EpisodeHandle,
} from "../fixtures/demoHarness";

const NARRATION = {
  chain:
    "Put four magnets in a straight horizontal line and run Sweep in Analyze mode. Every random start collapses into one ferromagnetic head-to-tail chain.",
  saddle:
    "Now rearrange those same four magnets into a two-by-two square, all pointing right, and click Relax followed by Compute modes.",
  redBar:
    "Look at the bright red bar below the midline in the eigen-spectrum. Perfect mirror symmetry trapped gradient descent on an unstable saddle point—animating Mode zero shows how it wants to fold.",
  vortex:
    "Stop the animation and run Sweep with random starts to break symmetry. Immediately all four magnets lock into a closed flux-loop microvortex, and every spectrum bar turns green.",
  outro:
    "Explore all four resonant modes and coupling lines yourself in Experiments 2 and 3.",
} as const;

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 2: Chains, Vortices & the Symmetry-Trapped Saddle", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "02-saddle-and-vortex",
      title: "Episode 2 — Chains, Vortices & the Symmetry-Trapped Saddle",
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

  test("1D chain, 2x2 symmetry-trapped saddle, and closed microvortex", async ({
    page,
  }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installDeterministicEnv(page, 101);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 2",
      title: "Chains, Vortices & the Symmetry-Trapped Saddle",
      subtitle:
        "1D alignment, 2D flux closure, and catching gradient descent on a mountain pass",
      commands: ["rect:4x1", "square:2", "Compute modes"],
    });

    await page.goto(url);
    await waitForAppReady(page);
    await installDemoCursor(page, paced);

    demo.startSection(
      "1D Ferromagnetic Chain (rect:4x1)",
      "Four inline dipoles have zero frustration and snap into a single head-to-tail state.",
    );
    await loadLattice(page, buildLatticeDoc(makeRectMagnets(4, 1)), 1.4);
    await narrator.speakDuring(page, NARRATION.chain, async () => {
      await demoClick(page, page.locator('button[data-mode="analysis"]'), paced);
      await openSettings(page, paced, { dock: true });
      await demoSetInput(page, page.locator("#sweep-starts"), 100, paced);
      await demoClick(page, page.locator("#sweep"), paced);
      await waitForSweepDone(page);
      await demoClick(page, page.locator("#catalog > *").first(), paced);
      await waitForRender(page);
    });
    await demo.capture(
      page,
      "01-chain-ground-state",
      "1D ferromagnetic chain (rect:4x1): monostable head-to-tail ground state (U = -6.574).",
    );

    demo.startSection(
      "Symmetry-Trapped Saddle Point (square:2)",
      "Relaxing uniform θ = 0 on a 2×2 square preserves mirror symmetry and stops on an index-1 saddle.",
    );
    await loadLattice(page, buildLatticeDoc(makeRectMagnets(2, 2)), 1.65);
    await narrator.speakDuring(page, NARRATION.saddle, async () => {
      await ensureControlVisible(page, page.locator("#relax"), paced, { dock: true });
      await demoClick(page, page.locator("#relax"), paced);
      await demoClick(page, page.locator("#analyze"), paced);
      await expect(page.locator("#heatmap-wrap")).toHaveClass(/show/);
      await page.locator("#spectrum").scrollIntoViewIfNeeded();
      await waitForRender(page);
    });
    await demo.capture(
      page,
      "02-symmetry-saddle",
      "Uniform square:2 relaxes onto an index-1 saddle (U = -2.617) with a red unstable mode (ω₀ = -1.328).",
    );

    await narrator.speakDuring(page, NARRATION.redBar, async () => {
      await ensureControlVisible(page, page.locator("#anim-mode"), paced, { dock: true });
      await demoClick(page, page.locator("#anim-mode"), paced);
      await page.waitForTimeout(paced ? 2200 : 350);
    });
    await demo.capture(
      page,
      "03-unstable-mode-anim",
      "Animating Mode 0 reveals the scissoring instability that collapses into a flux loop.",
    );

    demo.startSection(
      "Closed Flux-Loop Microvortex",
      "Breaking symmetry via Sweep lands 100% of starts in the closed microvortex with all-positive modes.",
    );
    await narrator.speakDuring(page, NARRATION.vortex, async () => {
      await demoClick(page, page.locator("#anim-mode"), paced);
      await ensureControlVisible(page, page.locator("#sweep"), paced, { dock: true });
      await demoClick(page, page.locator("#sweep"), paced);
      await waitForSweepDone(page);
      await demoClick(page, page.locator("#catalog > *").first(), paced);
      await ensureControlVisible(page, page.locator("#analyze"), paced, { dock: true });
      await demoClick(page, page.locator("#analyze"), paced);
      await expect(page.locator("#heatmap-wrap")).toHaveClass(/show/);
      await ensureControlVisible(page, page.locator("#anim-mode"), paced, { dock: true });
      await demoClick(page, page.locator("#anim-mode"), paced);
      await page.locator("#spectrum").scrollIntoViewIfNeeded();
      await page.waitForTimeout(paced ? 1400 : 250);
    });
    await demo.capture(
      page,
      "04-microvortex-modes",
      "Stable 2×2 microvortex (U = -6.707, |Γ| = 1.00) with all green eigen-spectrum bars and coupling lines.",
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
