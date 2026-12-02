// Playwright headless Chromium harness for visual rendering (`render`)
// and live-page parity verification (`verify`).
// Dynamically imports `playwright` so pure Node.js subcommands have zero
// external runtime dependencies.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {loadArrangement, runSimulate} from './runner.mjs';
import {exportJSON} from '../src/io/serialize.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
};

function startStaticServer(rootDir) {
    return new Promise((resolve, reject) => {
        const server = http.createServer((req, res) => {
            const urlPath = (req.url || '/').split('?')[0];
            const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
            const filePath = path.resolve(rootDir, rel);
            if (!filePath.startsWith(rootDir)) {
                res.writeHead(403);
                res.end('Forbidden');
                return;
            }
            fs.readFile(filePath, (err, data) => {
                if (err) {
                    res.writeHead(404);
                    res.end('Not Found');
                    return;
                }
                const ext = path.extname(filePath).toLowerCase();
                res.writeHead(200, {'Content-Type': MIME[ext] || 'application/octet-stream'});
                res.end(data);
            });
        });
        server.on('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const addr = server.address();
            resolve({server, url: `http://127.0.0.1:${addr.port}/index.html`});
        });
    });
}

async function loadPlaywright() {
    try {
        return await import('playwright');
    } catch {
        return null;
    }
}

/**
 * Capture PNG figures of `#scene`, `#heatmap`, `#spectrum`, and `#graph`
 * for a JSON arrangement or preset.
 */
export async function renderWithPlaywright({input, preset, outDir, headless = true, timeout = 60000}) {
    const pw = await loadPlaywright();
    if (!pw) {
        throw new Error(
            'Playwright is not installed. Install it with `npm i -D playwright` (or `pnpm add -D playwright`) to use `render`.',
        );
    }

    let docText;
    if (input) {
        docText = fs.readFileSync(input, 'utf8');
    } else {
        const {lattice, params} = loadArrangement({preset});
        docText = exportJSON(lattice, params);
    }

    const figDir = path.join(outDir, 'figures');
    fs.mkdirSync(figDir, {recursive: true});

    const {server, url} = await startStaticServer(EXP_DIR);
    let browser;
    try {
        browser = await pw.chromium.launch({headless});
        const page = await browser.newPage({viewport: {width: 1280, height: 800}});
        page.setDefaultTimeout(timeout);
        await page.goto(url, {waitUntil: 'networkidle'});
        await page.evaluate((raw) => {
            window.__ml.importDoc(raw);
            window.__ml.setMode('analysis');
            window.__ml.computeModes();
        }, docText);

        const files = [];
        const shot = async (selector, filename) => {
            const loc = page.locator(selector);
            if (await loc.isVisible()) {
                const target = path.join(figDir, filename);
                await loc.screenshot({path: target});
                files.push(target);
            }
        };

        await shot('#scene', 'scene.png');
        await shot('#heatmap', 'heatmap.png');
        await shot('#spectrum', 'spectrum.png');
        await shot('#graph', 'graph.png');
        return files;
    } finally {
        if (browser) await browser.close();
        server.close();
    }
}

/**
 * Verify numerical parity between the pure Node.js engine and the live browser
 * app (`window.__ml`) on a deterministic 2-magnet trajectory.
 */
export async function verifyWithPlaywright({headless = true, timeout = 60000, required = false} = {}) {
    const pw = await loadPlaywright();
    if (!pw) {
        if (required) {
            throw new Error(
                'Playwright parity check was requested (--playwright) but `playwright` is not installed.',
            );
        }
        return {skipped: true, ok: true, reason: 'playwright package not installed'};
    }

    const steps = 100;
    const h = 0.02;
    const nodeSim = runSimulate({h, steps, sampleEvery: steps, integrator: 'verlet'});

    const {server, url} = await startStaticServer(EXP_DIR);
    let browser;
    try {
        browser = await pw.chromium.launch({headless});
        const page = await browser.newPage({viewport: {width: 1280, height: 800}});
        page.setDefaultTimeout(timeout);
        await page.goto(url, {waitUntil: 'networkidle'});

        const browserRes = await page.evaluate(
            ({steps: nSteps, h: dt}) => {
                localStorage.clear();
                const doc = JSON.stringify({
                    version: 1,
                    grid: {pitch: 48, snap: true, extent: 8},
                    params: {k: 1, I: 1, gamma: 0, m: 1},
                    magnets: [
                        {id: 0, cell: [-1, 0], theta: 0.6},
                        {id: 1, cell: [1, 0], theta: Math.PI - 0.6},
                    ],
                });
                window.__ml.importDoc(doc);
                document.getElementById('h').value = String(dt);
                document.getElementById('integrator').value = 'verlet';
                window.__ml.setMode('sim');
                for (let k = 0; k < nSteps; k++) window.__ml.step();
                return {
                    theta: Array.from(window.__ml.state.theta),
                    E: Number(document.getElementById('E-val').textContent),
                };
            },
            {steps, h},
        );

        const nodeDoc = JSON.parse(nodeSim.finalJSON);
        let maxDiff = 0;
        for (let i = 0; i < nodeDoc.magnets.length; i++) {
            maxDiff = Math.max(maxDiff, Math.abs(nodeDoc.magnets[i].theta - browserRes.theta[i]));
        }
        const ok = maxDiff < 1e-12;
        return {skipped: false, ok, detail: `max|Δθ|=${maxDiff.toExponential(2)}`};
    } finally {
        if (browser) await browser.close();
        server.close();
    }
}
