import { expect, test } from "@playwright/test";
import {
  buildLatticeDoc,
  demoClick,
  demoSetInput,
  ensureControlVisible,
  expandSection,
  installDemoCursor,
  installDeterministicEnv,
  loadLattice,
  makeRectMagnets,
  openSettings,
  setupEpisode,
  showIntroSplash,
  showOutroSplash,
  waitForAppReady,
  waitForBasinsDone,
  waitForRender,
  waitForSweepDone,
  type EpisodeHandle,
} from "../fixtures/demoHarness";

const NARRATION = {
  sweep:
    "Expand the grid to a three-by-three square of nine magnets and run Sweep. Adding a center magnet frustrates the flux loop, splitting the landscape into two competing stable states.",
  state1:
    "State one, the striped ground state, captures about two-thirds of random starts—yet look at its eigen-spectrum: Mode zero is razor-soft at omega zero point one five.",
  state2:
    "Now click State two, the swirling metastable vortex. Its softest mode is four times stiffer in curvature, yet it captures only about a third of random starts.",
  basins:
    "Running Basins maps the transition graph connecting both valleys—proving that local linear stiffness does not determine global basin stability.",
  outro:
    "Try kicking State two across the barrier by hand in Experiment 4.",
} as const;

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 3: 3×3 Geometric Frustration & Stiffness Inversion", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "03-frustrated-bistability",
      title: "Episode 3 — 3×3 Geometric Frustration & Stiffness Inversion",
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

  test("3x3 bistable landscape, stiffness inversion, and transition graph", async ({
    page,
  }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installDeterministicEnv(page, 101);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 3",
      title: "3×3 Frustration & Stiffness Inversion",
      subtitle:
        "When a 4× softer ground state captures twice as much configuration space",
      commands: ["square:3", "Sweep 200", "Basins"],
    });

    await page.goto(url);
    await waitForAppReady(page);
    await installDemoCursor(page, paced);
    await loadLattice(page, buildLatticeDoc(makeRectMagnets(3, 3)), 1.45);

    demo.startSection(
      "Frustrated 3×3 Sweep",
      "Sweeping 200 starts on square:3 reveals two symmetry-unique stable equilibria.",
    );
    await narrator.speakDuring(page, NARRATION.sweep, async () => {
      await demoClick(page, page.locator('button[data-mode="analysis"]'), paced);
      await openSettings(page, paced, { dock: true });
      await demoSetInput(page, page.locator("#sweep-starts"), 200, paced);
      await demoClick(page, page.locator("#sweep"), paced);
      await waitForSweepDone(page);
    });
    await expect(page.locator("#catalog > *")).toHaveCount(2);
    await demo.capture(
      page,
      "01-sq3-catalog",
      "square:3 catalog: two competing stable states discovered from 200 starts.",
    );

    demo.startSection(
      "Soft Ground State (#1) vs. 4× Stiffer Metastable State (#2)",
      "Comparing Mode 0 frequencies shows local stiffness is inverted relative to global basin share.",
    );
    await narrator.speakDuring(page, NARRATION.state1, async () => {
      await demoClick(page, page.locator("#catalog > *").nth(0), paced);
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
      "02-sq3-soft-gs",
      "State #1 (ground state): U = -16.509, ultra-soft ω₀ = 0.147, capturing ~65–68% of starts.",
    );

    await narrator.speakDuring(page, NARRATION.state2, async () => {
      await demoClick(page, page.locator("#anim-mode"), paced);
      await ensureControlVisible(page, page.locator("#catalog > *").nth(1), paced, { dock: true });
      await demoClick(page, page.locator("#catalog > *").nth(1), paced);
      await ensureControlVisible(page, page.locator("#analyze"), paced, { dock: true });
      await demoClick(page, page.locator("#analyze"), paced);
      await page.locator("#spectrum").scrollIntoViewIfNeeded();
      await waitForRender(page);
    });
    await demo.capture(
      page,
      "03-sq3-stiff-metastable",
      "State #2 (metastable vortex): U = -16.366, 4× stiffer (ω₀ = 0.292), ~32–35% basin share.",
    );

    demo.startSection(
      "Inter-Basin Transition Graph",
      "Basin bisection maps escape pathways and barriers between #1 and #2.",
    );
    await narrator.speakDuring(page, NARRATION.basins, async () => {
      await expandSection(page, "analysis-transitions", paced);
      await demoSetInput(page, page.locator("#basin-dirs"), 8, paced);
      await demoClick(page, page.locator("#basins"), paced);
      await waitForBasinsDone(page);
      await page.locator("#graph").scrollIntoViewIfNeeded();
      await waitForRender(page);
    });
    await demo.capture(
      page,
      "04-sq3-transitions",
      "Transition graph for square:3 connecting both valleys and symmetry self-flips.",
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
