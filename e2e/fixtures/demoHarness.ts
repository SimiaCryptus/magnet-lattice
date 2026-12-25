import { createServer, type Server } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { DemoReport } from "../demoReport";
import { DemoNarrator } from "../narrator";
import { createSplashHelpers } from "./splash";
import {
  demoClick,
  demoSelect,
  demoType,
  installDemoCursor,
} from "./uiMotion";

export { demoClick, demoSelect, demoType, installDemoCursor };

const PROJECT_NAME = "Magnet Lattice";
const REPO_ROOT = path.resolve(import.meta.dirname, "..", "..");
const MATH_ROOT = path.resolve(REPO_ROOT, "..", "..");
export const DEMO_ROOT = path.join(REPO_ROOT, "demo");
export const SERIES_DIR = path.join(DEMO_ROOT, "series");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

const splash = createSplashHelpers({
  brandLabel: "Magnet Lattice",
  repoUrl: "https://math.cognotik.com/experiments/magnet-lattice/index.html",
  installCmd: "cd experiments/magnet-lattice && python3 -m http.server 8000",
});

export const { showIntroSplash, showOutroSplash } = splash;

interface StaticServer {
  url: string;
  stop: () => Promise<void>;
}

async function startStaticAppServer(): Promise<StaticServer> {
  const server: Server = createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const pathname = decodeURIComponent(rawUrl.split("?")[0] ?? "/");
    const rel =
      pathname === "/"
        ? "experiments/magnet-lattice/index.html"
        : pathname.replace(/^\/+/, "");
    let filePath = path.resolve(MATH_ROOT, rel);

    if (!filePath.startsWith(MATH_ROOT)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404);
      res.end(`Not found: ${pathname}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    res.end(body);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address() as AddressInfo;
  const url = `http://127.0.0.1:${addr.port}/experiments/magnet-lattice/index.html`;

  return {
    url,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
      }),
  };
}

/**
 * Inject a clean localStorage state and deterministic Mulberry32 PRNG before the app boots.
 */
export async function installDeterministicEnv(
  page: Page,
  seed = 101,
): Promise<void> {
  await page.addInitScript((s: number) => {
    try {
      localStorage.clear();
    } catch {
      /* ignore */
    }
    let a = s >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, seed);
}

/** Wait two animation frames so the canvas has rendered the latest state. */
export async function waitForRender(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/** Wait until the revamped experiment UI shell and magnet-lattice engine are ready. */
export async function waitForAppReady(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const w = window as unknown as {
      __ml?: { lattice?: { count: number } };
      ExperimentUI?: unknown;
    };
    const canvas = document.getElementById("scene") as HTMLCanvasElement | null;
    return (
      Boolean(w.__ml?.lattice) &&
      Boolean(w.ExperimentUI) &&
      Boolean(canvas && canvas.width > 0 && canvas.height > 0)
    );
  });
  await waitForRender(page);
}

/** Read the floating HUD telemetry readout text. */
export async function readTelemetry(page: Page): Promise<string> {
  return ((await page.locator("#telemetry").textContent()) ?? "").trim();
}

/** Return true if the centralized Settings popup is currently open. */
export async function isSettingsOpen(page: Page): Promise<boolean> {
  return !(await page.locator("#settings-popup").isHidden());
}

/** Open the centralized Settings popup, optionally docking it to the right split-pane. */
export async function openSettings(
  page: Page,
  paced: boolean,
  opts: { dock?: boolean } = {},
): Promise<void> {
  if (!(await isSettingsOpen(page))) {
    await demoClick(page, page.locator("#btn-settings"), paced);
    await page.locator("#settings-popup").waitFor({ state: "visible" });
  }
  if (opts.dock !== undefined) {
    await dockSettings(page, opts.dock, paced);
  }
  await waitForRender(page);
}

/** Close the centralized Settings popup for clean full-viewport canvas shots. */
export async function closeSettings(
  page: Page,
  paced: boolean,
): Promise<void> {
  if (await isSettingsOpen(page)) {
    await demoClick(page, page.locator("#btn-close-settings"), paced);
    await page.locator("#settings-popup").waitFor({ state: "hidden" });
    await waitForRender(page);
  }
}

/** Toggle docked right split-pane vs floating Settings popup. */
export async function dockSettings(
  page: Page,
  docked: boolean,
  paced: boolean,
): Promise<void> {
  const currentDock = await page.locator("#app").getAttribute("data-dock");
  const isDocked = currentDock === "right" || currentDock === "left";
  if (isDocked !== docked) {
    if (!(await isSettingsOpen(page))) {
      await demoClick(page, page.locator("#btn-settings"), paced);
      await page.locator("#settings-popup").waitFor({ state: "visible" });
    }
    await demoClick(page, page.locator("#btn-dock"), paced);
    await waitForRender(page);
  }
}

export type SettingsTabId =
  | "tab-draw"
  | "tab-sim"
  | "tab-analysis"
  | "tab-vis"
  | "tab-about";

/** Switch to a tab inside the Settings popup (opening Settings first if needed). */
export async function selectSettingsTab(
  page: Page,
  tabId: SettingsTabId,
  paced: boolean,
  opts: { dock?: boolean } = {},
): Promise<void> {
  await openSettings(page, paced, opts);
  const tab = page.locator(`#${tabId}`);
  if ((await tab.getAttribute("aria-selected")) !== "true") {
    await demoClick(page, tab, paced);
    await waitForRender(page);
  }
}

/** Ensure a collapsible `<details class="exp-section">` is expanded. */
export async function expandSection(
  page: Page,
  sectionId: string,
  paced: boolean,
): Promise<void> {
  const details = page.locator(`details.exp-section[data-section-id="${sectionId}"]`);
  const isOpen = await details.evaluate((el) => (el as HTMLDetailsElement).open);
  if (!isOpen) {
    await demoClick(page, details.locator("> summary.exp-section-summary"), paced);
    await waitForRender(page);
  }
}

/** Ensure a collapsible `<details class="exp-section">` is collapsed. */
export async function collapseSection(
  page: Page,
  sectionId: string,
  paced: boolean,
): Promise<void> {
  const details = page.locator(`details.exp-section[data-section-id="${sectionId}"]`);
  const isOpen = await details.evaluate((el) => (el as HTMLDetailsElement).open);
  if (isOpen) {
    await demoClick(page, details.locator("> summary.exp-section-summary"), paced);
    await waitForRender(page);
  }
}

/**
 * Ensure a control (which may live inside the Settings popup, an inactive tab,
 * or a collapsed `<details class="exp-section">`) is revealed and scrolled into view.
 */
export async function ensureControlVisible(
  page: Page,
  locator: Locator,
  paced: boolean,
  opts: { dock?: boolean } = {},
): Promise<void> {
  const info = await locator.evaluate((el) => {
    const popup = el.closest("#settings-popup");
    if (!popup) {
      return { inPopup: false, panelId: null as string | null, closedSections: [] as string[] };
    }
    const panel = el.closest('[role="tabpanel"]');
    const closedSections: string[] = [];
    let cur: Element | null = el.parentElement;
    while (cur && cur !== popup) {
      if (cur.tagName === "DETAILS" && !(cur as HTMLDetailsElement).open) {
        const sid = (cur as HTMLElement).dataset.sectionId;
        if (sid) closedSections.unshift(sid);
      }
      cur = cur.parentElement;
    }
    return {
      inPopup: true,
      panelId: panel ? panel.id : null,
      closedSections,
    };
  });

  if (info.inPopup) {
    await openSettings(page, paced, opts);
    if (info.panelId) {
      const tab = page.locator(
        `#settings-popup [role="tab"][aria-controls="${info.panelId}"]`,
      );
      if ((await tab.count()) > 0 && (await tab.getAttribute("aria-selected")) !== "true") {
        await demoClick(page, tab, paced);
      }
    }
    for (const sid of info.closedSections) {
      await expandSection(page, sid, paced);
    }
  }

  await locator.scrollIntoViewIfNeeded();
}

/** Set a range or number input visibly and dispatch input + change events. */
export async function demoSetInput(
  page: Page,
  locator: Locator,
  value: number | string,
  paced: boolean,
): Promise<void> {
  await ensureControlVisible(page, locator, paced);
  if (paced) {
    await demoClick(page, locator, true, 220);
  }
  await locator.evaluate((el, val) => {
    const input = el as HTMLInputElement;
    input.value = String(val);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
  await waitForRender(page);
}

export interface MagnetSpec {
  id: number;
  cell: [number, number];
  theta: number;
}

/** Build a valid Magnet Lattice v1 JSON document for deterministic loading. */
export function buildLatticeDoc(
  magnets: MagnetSpec[],
  params: { k?: number; I?: number; gamma?: number; m?: number } = {},
  grid: { pitch?: number; snap?: boolean; extent?: number | null } = {},
) {
  return {
    version: 1,
    grid: {
      pitch: grid.pitch ?? 48,
      snap: grid.snap ?? true,
      extent: grid.extent !== undefined ? grid.extent : 8,
    },
    params: {
      k: params.k ?? 1.0,
      I: params.I ?? 1.0,
      gamma: params.gamma ?? 0.0,
      m: params.m ?? 1.0,
    },
    magnets,
  };
}

/** Preset generators matching src/model/presets.js coordinates. */
export function makeRectMagnets(
  W: number,
  H: number,
  thetaFn: (idx: number) => number = () => 0,
  vacancies: number[] = [],
): MagnetSpec[] {
  const drop = new Set(vacancies);
  const ox = Math.floor(W / 2);
  const oy = Math.floor(H / 2);
  const out: MagnetSpec[] = [];
  let idx = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!drop.has(idx)) {
        out.push({ id: out.length, cell: [x - ox, y - oy], theta: thetaFn(idx) });
      }
      idx++;
    }
  }
  return out;
}

/** Load a layout document directly through window.__ml.importDoc and recenter camera. */
export async function loadLattice(
  page: Page,
  doc: ReturnType<typeof buildLatticeDoc>,
  zoom = 1.45,
): Promise<void> {
  await page.evaluate(
    ({ d, z }) => {
      const ml = (window as unknown as {
        __ml: {
          importDoc: (raw: unknown) => number;
          renderer: { offset: [number, number]; zoom: number };
        };
      }).__ml;
      ml.importDoc(d);
      ml.renderer.offset = [0, 0];
      ml.renderer.zoom = z;
      window.dispatchEvent(new Event("resize"));
    },
    { d: doc, z: zoom },
  );
  await waitForRender(page);
}

/** Wait until a running MinimaSweep finishes. */
export async function waitForSweepDone(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const ml = (window as unknown as { __ml?: { sweep: unknown; catalog: unknown[] } }).__ml;
    return !!ml && ml.sweep === null && ml.catalog.length > 0;
  }, undefined, { timeout: 30_000 });
  await waitForRender(page);
}

/** Wait until a running BasinAnalysis (and any follow-up warm sweep) finishes. */
export async function waitForBasinsDone(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const ml = (window as unknown as { __ml?: { basinJob: unknown; sweep: unknown } }).__ml;
    return !!ml && ml.basinJob === null && ml.sweep === null;
  }, undefined, { timeout: 60_000 });
  await waitForRender(page);
}

export interface EpisodeHandle {
  url: string;
  demo: DemoReport;
  narrator: DemoNarrator;
  stopAll: (passed: boolean, rawVideoPath?: string) => Promise<void>;
}

export interface SetupEpisodeOptions {
  slug: string;
  title: string;
  narrationLines: readonly string[];
}

export async function setupEpisode(
  options: SetupEpisodeOptions,
): Promise<EpisodeHandle> {
  const demoDir = path.join(SERIES_DIR, options.slug);
  const demo = new DemoReport({
    demoDir,
    demoRoot: DEMO_ROOT,
    title: options.title,
    projectName: PROJECT_NAME,
  });
  demo.init();

  const narrator = new DemoNarrator();
  await narrator.prerender([...options.narrationLines]);

  const server = await startStaticAppServer();

  return {
    url: server.url,
    demo,
    narrator,
    stopAll: async (passed: boolean, rawVideoPath?: string) => {
      try {
        if (rawVideoPath && narrator.enabled) {
          const composed = narrator.composeVideo(rawVideoPath, demo.demoDir, "video");
          if (composed) {
            demo.setVideo({
              videoRelPath: path.basename(composed.videoPath),
              srtRelPath: path.basename(composed.srtPath),
              vttRelPath: path.basename(composed.vttPath),
              durationSec: composed.durationSec,
              ttsProvider: composed.provider,
              cueCount: composed.cueCount,
            });
          }
        }
        demo.write();
      } finally {
        narrator.cleanup();
        await server.stop();
      }
      if (!passed) {
        // Report is still written for inspection.
      }
    },
  };
}
