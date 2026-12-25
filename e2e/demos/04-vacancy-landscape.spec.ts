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
    "What happens if we remove just the single center magnet from our three-by-three square? Fewer magnets might sound simpler—let's run Sweep and see.",
  state1:
    "Instead of getting simpler, the landscape doubles from two states to four! State one is an ultra-stiff closed flux loop—the stiffest equilibrium in our entire study—yet it wins less than a third of random starts.",
  state2:
    "Click State two: it is five-and-a-half times softer and higher in energy, yet its eight-fold symmetry orbit captures nearly half of configuration space!",
  basins:
    "Clicking Basins reveals a rich four-node transition web, with amber low-barrier arrows cascading from higher-energy states three and four down toward the vortex.",
  outro:
    "Compare a center vacancy against a corner vacancy in Experiment 5.",
} as const;

let ep: EpisodeHandle | undefined;
let rawVideoPath: string | undefined;

test.describe("Episode 4: Punching a Hole — The Vacancy Landscape", () => {
  test.beforeAll(async () => {
    ep = await setupEpisode({
      slug: "04-vacancy-landscape",
      title: "Episode 4 — Punching a Hole: The Vacancy Landscape",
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

  test("Center-vacancy 4-state landscape and transition graph", async ({
    page,
  }) => {
    const { url, demo, narrator } = ep!;
    const paced = narrator.enabled;

    await installDeterministicEnv(page, 101);
    narrator.start();

    await showIntroSplash(page, narrator, {
      badge: "Episode 4",
      title: "Punching a Hole: The Vacancy Landscape",
      subtitle:
        "How deleting one center magnet doubles the landscape to 4 states",
      commands: ["square:3:vac=4", "4 States", "Transitions"],
    });

    await page.goto(url);
    await waitForAppReady(page);
    await installDemoCursor(page, paced);
    await loadLattice(page, buildLatticeDoc(makeRectMagnets(3, 3, () => 0, [4])), 1.45);

    demo.startSection(
      "Vacancy-Induced 4-State Sweep",
      "Deleting the center magnet of square:3 doubles the catalog from 2 to 4 stable states.",
    );
    await narrator.speakDuring(page, NARRATION.sweep, async () => {
      await demoClick(page, page.locator('button[data-mode="analysis"]'), paced);
      await openSettings(page, paced, { dock: true });
      await demoSetInput(page, page.locator("#sweep-starts"), 200, paced);
      await demoClick(page, page.locator("#sweep"), paced);
      await waitForSweepDone(page);
    });
    await expect(page.locator("#catalog > *")).toHaveCount(4);
    await demo.capture(
      page,
      "01-vac4-catalog",
      "square:3:vac=4 catalog: 4 stable states emerge when the center magnet is removed.",
    );

    demo.startSection(
      "Stiffest Vortex (#1) vs. Dominant Softer State (#2)",
      "The razor-stiff closed vortex (#1) loses basin share to the 5.5× softer metastable state (#2).",
    );
    await narrator.speakDuring(page, NARRATION.state1, async () => {
      await demoClick(page, page.locator("#catalog > *").nth(0), paced);
      await ensureControlVisible(page, page.locator("#analyze"), paced, { dock: true });
      await demoClick(page, page.locator("#analyze"), paced);
      await page.locator("#spectrum").scrollIntoViewIfNeeded();
      await waitForRender(page);
    });
    await demo.capture(
      page,
      "02-vac4-stiff-vortex",
      "State #1: closed flux vortex (U = -15.333, λ_min = 2.80, ~31% basin share).",
    );

    await narrator.speakDuring(page, NARRATION.state2, async () => {
      await ensureControlVisible(page, page.locator("#catalog > *").nth(1), paced, { dock: true });
      await demoClick(page, page.locator("#catalog > *").nth(1), paced);
      await ensureControlVisible(page, page.locator("#analyze"), paced, { dock: true });
      await demoClick(page, page.locator("#analyze"), paced);
      await page.locator("#spectrum").scrollIntoViewIfNeeded();
      await waitForRender(page);
    });
    await demo.capture(
      page,
      "03-vac4-dominant-soft",
      "State #2: 5.5× softer (λ_min = 0.51) with orbit 8, capturing nearly half of random starts.",
    );

    demo.startSection(
      "Four-State Transition Graph",
      "Basins builds a 4-node network linking higher-energy partial domain walls down to the vortex.",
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
      "04-vac4-transition-graph",
      "4-state transition graph for square:3:vac=4 showing amber low-barrier cascades.",
    );

    await narrator.say(page, NARRATION.outro);
    await showOutroSplash(page, narrator);
  });
});
