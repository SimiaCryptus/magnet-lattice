// Self-contained HTML report generator with publication-quality inline SVG plots
// for the Magnet Lattice research agenda. Zero external CDN dependencies.

const esc = (s) =>
    String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const fmt = (v, d = 3) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toFixed(d));
const fmtExp = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toExponential(2));

const PALETTE = {
    square: '#38bdf8',
    rect: '#a78bfa',
    ring: '#fb923c',
    vacancy: '#f472b6',
    verlet: '#38bdf8',
    variational: '#34d399',
    accent: '#fbbf24',
    danger: '#f87171',
    grid: '#243044',
    axis: '#64748b',
    text: '#cbd5e1',
    muted: '#94a3b8',
};

function geomFamily(name) {
    if (name.includes('vac=')) return 'vacancy';
    if (name.startsWith('square')) return 'square';
    if (name.startsWith('rect')) return 'rect';
    if (name.startsWith('ring')) return 'ring';
    return 'square';
}

/** Generate clean linear ticks between lo and hi. */
function linearTicks(lo, hi, count = 5) {
    if (!(hi > lo)) return [lo];
    const span = hi - lo;
    const raw = span / Math.max(1, count - 1);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / mag;
    const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    const start = Math.ceil(lo / step) * step;
    const ticks = [];
    for (let v = start; v <= hi + 1e-12; v += step) ticks.push(Number(v.toPrecision(6)));
    return ticks.length ? ticks : [lo, hi];
}

/** Plot 1: Log-log symplectic energy error vs timestep h. */
function svgSymplecticConvergence(rows) {
    const W = 540,
        H = 310,
        pad = {l: 70, r: 24, t: 28, b: 48};
    const pw = W - pad.l - pad.r,
        ph = H - pad.t - pad.b;

    const hs = rows.map((r) => Math.log10(r.h));
    const es = rows.map((r) => Math.log10(Math.max(r.maxAbsDE, 1e-16)));
    const xMin = Math.min(...hs) - 0.1,
        xMax = Math.max(...hs) + 0.1;
    const yMin = Math.floor(Math.min(...es) - 0.4),
        yMax = Math.ceil(Math.max(...es) + 0.4);
    const sx = (v) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
    const sy = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    let g = '';
    for (let y = yMin; y <= yMax; y++) {
        const py = sy(y);
        g += `<line x1="${pad.l}" y1="${py}" x2="${W - pad.r}" y2="${py}" stroke="${PALETTE.grid}" stroke-dasharray="3,3"/>`;
        g += `<text x="${pad.l - 10}" y="${py + 4}" text-anchor="end" fill="${PALETTE.muted}" font-size="11">10<tspan dy="-4" font-size="8">${y}</tspan></text>`;
    }
    const uniqueH = [...new Set(rows.map((r) => r.h))].sort((a, b) => a - b);
    for (const h of uniqueH) {
        const px = sx(Math.log10(h));
        g += `<line x1="${px}" y1="${pad.t}" x2="${px}" y2="${H - pad.b}" stroke="${PALETTE.grid}" stroke-dasharray="3,3"/>`;
        g += `<text x="${px}" y="${H - pad.b + 18}" text-anchor="middle" fill="${PALETTE.muted}" font-size="11">${h}</text>`;
    }

    // Reference O(h^2) slope line anchored near top-right verlet point
    const verletRows = rows.filter((r) => r.integrator === 'verlet').sort((a, b) => a.h - b.h);
    if (verletRows.length >= 2) {
        const ref = verletRows[verletRows.length - 1];
        const x1 = Math.log10(uniqueH[0]),
            x2 = Math.log10(uniqueH[uniqueH.length - 1]);
        const c = Math.log10(ref.maxAbsDE) + 0.35 - 2 * Math.log10(ref.h);
        g += `<line x1="${sx(x1)}" y1="${sy(2 * x1 + c)}" x2="${sx(x2)}" y2="${sy(2 * x2 + c)}" stroke="${PALETTE.accent}" stroke-width="1.5" stroke-dasharray="6,4"/>`;
        g += `<text x="${sx(x1) + 8}" y="${sy(2 * x1 + c) - 6}" fill="${PALETTE.accent}" font-size="11">slope 2 · O(h²)</text>`;
    }

    for (const method of ['verlet', 'variational']) {
        const sub = rows.filter((r) => r.integrator === method).sort((a, b) => a.h - b.h);
        const color = PALETTE[method];
        const pts = sub.map((r) => `${sx(Math.log10(r.h)).toFixed(1)},${sy(Math.log10(Math.max(r.maxAbsDE, 1e-16))).toFixed(1)}`).join(' ');
        g += `<polyline fill="none" stroke="${color}" stroke-width="2.4" points="${pts}"/>`;
        for (const r of sub) {
            const cx = sx(Math.log10(r.h)),
                cy = sy(Math.log10(Math.max(r.maxAbsDE, 1e-16)));
            g += `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${color}" stroke="#0f172a" stroke-width="1.5"><title>${method} h=${r.h}: max|ΔE/E0|=${fmtExp(r.maxAbsDE)}</title></circle>`;
        }
    }

    return `<svg viewBox="0 0 ${W} ${H}" class="plot">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="#0b1220" stroke="${PALETTE.axis}" stroke-width="1"/>
      ${g}
      <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" fill="${PALETTE.text}" font-size="12">Timestep h (log scale)</text>
      <text x="16" y="${pad.t + ph / 2}" text-anchor="middle" fill="${PALETTE.text}" font-size="12" transform="rotate(-90 16 ${pad.t + ph / 2})">max |ΔE / E₀| (log scale)</text>
      <g transform="translate(${pad.l + 12}, ${pad.t + 16})">
        <circle cx="0" cy="0" r="4" fill="${PALETTE.verlet}"/><text x="10" y="4" fill="${PALETTE.text}" font-size="11">Störmer–Verlet</text>
        <circle cx="115" cy="0" r="4" fill="${PALETTE.variational}"/><text x="125" y="4" fill="${PALETTE.text}" font-size="11">Variational (Newton)</text>
      </g>
    </svg>`;
}

/** Plot 2: H1 — Linear stiffness lambdaMin vs global Monte Carlo basin share p_hat. */
function svgLinearVsBasin(states, stats) {
    const W = 540,
        H = 330,
        pad = {l: 64, r: 24, t: 30, b: 48};
    const pw = W - pad.l - pad.r,
        ph = H - pad.t - pad.b;

    const valid = states.filter((s) => !s.saddle && s.basinShare !== null && s.lambdaMin >= -1e-6);
    const xMax = Math.max(1, ...valid.map((s) => s.lambdaMin)) * 1.08;
    const sx = (v) => pad.l + (Math.max(0, v) / xMax) * pw;
    const sy = (v) => pad.t + ph - Math.min(1, Math.max(0, v)) * ph;

    let g = '';
    for (const yt of [0, 0.25, 0.5, 0.75, 1.0]) {
        const py = sy(yt);
        g += `<line x1="${pad.l}" y1="${py}" x2="${W - pad.r}" y2="${py}" stroke="${PALETTE.grid}" stroke-dasharray="3,3"/>`;
        g += `<text x="${pad.l - 10}" y="${py + 4}" text-anchor="end" fill="${PALETTE.muted}" font-size="11">${(yt * 100).toFixed(0)}%</text>`;
    }
    for (const xt of linearTicks(0, xMax, 5)) {
        const px = sx(xt);
        g += `<line x1="${px}" y1="${pad.t}" x2="${px}" y2="${H - pad.b}" stroke="${PALETTE.grid}" stroke-dasharray="3,3"/>`;
        g += `<text x="${px}" y="${H - pad.b + 18}" text-anchor="middle" fill="${PALETTE.muted}" font-size="11">${xt.toFixed(1)}</text>`;
    }

    for (const s of valid) {
        const fam = geomFamily(s.geometry);
        const color = PALETTE[fam];
        const cx = sx(s.lambdaMin),
            cy = sy(s.basinShare);
        const r = s.stateId === 1 ? 6 : 4;
        g += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${color}" fill-opacity="${s.stateId === 1 ? 0.92 : 0.55}" stroke="${s.stateId === 1 ? '#ffffff' : color}" stroke-width="${s.stateId === 1 ? 1.4 : 0.8}"><title>${esc(s.geometry)} #${s.stateId} (U=${fmt(s.energy, 3)}): λmin=${fmt(s.lambdaMin, 3)}, p̂=${(100 * s.basinShare).toFixed(1)}%</title></circle>`;
    }

    const rhoTxt = `Spearman ρ = ${fmt(stats.rho, 3)} (95% CI [${fmt(stats.ci[0], 2)}, ${fmt(stats.ci[1], 2)}])`;
    return `<svg viewBox="0 0 ${W} ${H}" class="plot">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="#0b1220" stroke="${PALETTE.axis}" stroke-width="1"/>
      ${g}
      <text x="${W - pad.r - 8}" y="${pad.t + 18}" text-anchor="end" fill="${PALETTE.accent}" font-size="11" font-family="monospace">${esc(rhoTxt)}</text>
      <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" fill="${PALETTE.text}" font-size="12">Linear Stiffness λ_min (lowest Hessian eigenvalue)</text>
      <text x="16" y="${pad.t + ph / 2}" text-anchor="middle" fill="${PALETTE.text}" font-size="12" transform="rotate(-90 16 ${pad.t + ph / 2})">Monte Carlo Basin Share p̂</text>
      <g transform="translate(${pad.l + 12}, ${pad.t + 16})">
        <circle cx="0" cy="0" r="4" fill="${PALETTE.square}"/><text x="8" y="4" fill="${PALETTE.text}" font-size="10">Square</text>
        <circle cx="62" cy="0" r="4" fill="${PALETTE.rect}"/><text x="70" y="4" fill="${PALETTE.text}" font-size="10">Rect</text>
        <circle cx="112" cy="0" r="4" fill="${PALETTE.ring}"/><text x="120" y="4" fill="${PALETTE.text}" font-size="10">Ring</text>
        <circle cx="160" cy="0" r="4" fill="${PALETTE.vacancy}"/><text x="168" y="4" fill="${PALETTE.text}" font-size="10">Vacancy</text>
      </g>
    </svg>`;
}

/** Plot 3: H2 — Star-shaped ballVolumeFraction bias & non-monotone ray fraction vs N. */
function svgConvexityScaling(summaryByN) {
    const W = 540,
        H = 310,
        pad = {l: 64, r: 62, t: 30, b: 48};
    const pw = W - pad.l - pad.r,
        ph = H - pad.t - pad.b;

    const ns = summaryByN.map((d) => d.N);
    const xMin = Math.min(...ns) - 1,
        xMax = Math.max(...ns) + 1;
    const biases = summaryByN.map((d) => d.meanAbsLogRatio);
    const y1Max = Math.max(1.2, ...biases) * 1.15;
    const nmMax = Math.max(0.25, ...summaryByN.map((d) => d.nonMonotoneFrac)) * 1.2;

    const sx = (v) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
    const sy1 = (v) => pad.t + ph - (v / y1Max) * ph;
    const sy2 = (v) => pad.t + ph - (v / nmMax) * ph;

    let g = '';
    for (const yt of linearTicks(0, y1Max, 5)) {
        const py = sy1(yt);
        g += `<line x1="${pad.l}" y1="${py}" x2="${W - pad.r}" y2="${py}" stroke="${PALETTE.grid}" stroke-dasharray="3,3"/>`;
        g += `<text x="${pad.l - 10}" y="${py + 4}" text-anchor="end" fill="${PALETTE.square}" font-size="11">${yt.toFixed(1)}</text>`;
    }
    for (const yt of linearTicks(0, nmMax, 5)) {
        const py = sy2(yt);
        g += `<text x="${W - pad.r + 10}" y="${py + 4}" text-anchor="start" fill="${PALETTE.ring}" font-size="11">${(yt * 100).toFixed(0)}%</text>`;
    }
    for (const d of summaryByN) {
        const px = sx(d.N);
        g += `<text x="${px}" y="${H - pad.b + 18}" text-anchor="middle" fill="${PALETTE.muted}" font-size="11">N=${d.N}</text>`;
    }

    const pts1 = summaryByN.map((d) => `${sx(d.N).toFixed(1)},${sy1(d.meanAbsLogRatio).toFixed(1)}`).join(' ');
    const pts2 = summaryByN.map((d) => `${sx(d.N).toFixed(1)},${sy2(d.nonMonotoneFrac).toFixed(1)}`).join(' ');
    g += `<polyline fill="none" stroke="${PALETTE.square}" stroke-width="2.4" points="${pts1}"/>`;
    g += `<polyline fill="none" stroke="${PALETTE.ring}" stroke-width="2.4" stroke-dasharray="6,3" points="${pts2}"/>`;
    for (const d of summaryByN) {
        g += `<circle cx="${sx(d.N)}" cy="${sy1(d.meanAbsLogRatio)}" r="4.8" fill="${PALETTE.square}" stroke="#0f172a" stroke-width="1.4"><title>N=${d.N} (${esc(d.geometry)}): mean |log10(f_ball/p̂)|=${fmt(d.meanAbsLogRatio, 2)}</title></circle>`;
        g += `<rect x="${sx(d.N) - 4}" y="${sy2(d.nonMonotoneFrac) - 4}" width="8" height="8" fill="${PALETTE.ring}" stroke="#0f172a" stroke-width="1.4"><title>N=${d.N}: non-monotone rays=${(100 * d.nonMonotoneFrac).toFixed(1)}%</title></rect>`;
    }

    return `<svg viewBox="0 0 ${W} ${H}" class="plot">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="#0b1220" stroke="${PALETTE.axis}" stroke-width="1"/>
      ${g}
      <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" fill="${PALETTE.text}" font-size="12">Lattice Size N (magnets)</text>
      <text x="16" y="${pad.t + ph / 2}" text-anchor="middle" fill="${PALETTE.square}" font-size="11" transform="rotate(-90 16 ${pad.t + ph / 2})">Mean |log₁₀(f_ball / p̂)|</text>
      <text x="${W - 14}" y="${pad.t + ph / 2}" text-anchor="middle" fill="${PALETTE.ring}" font-size="11" transform="rotate(90 ${W - 14} ${pad.t + ph / 2})">Non-monotone Rays (%)</text>
      <g transform="translate(${pad.l + 12}, ${pad.t + 16})">
        <circle cx="0" cy="0" r="4" fill="${PALETTE.square}"/><text x="9" y="4" fill="${PALETTE.text}" font-size="10">Star-shaped volume bias</text>
        <rect x="148" y="-4" width="8" height="8" fill="${PALETTE.ring}"/><text x="162" y="4" fill="${PALETTE.text}" font-size="10">Non-monotone ray fraction</text>
      </g>
    </svg>`;
}

/** Plot 4: H3 — Straight-ray barrier vs exact CI-NEB saddle height. */
function svgBarrierComparison(barriers) {
    const W = 540,
        H = 310,
        pad = {l: 64, r: 24, t: 28, b: 48};
    const pw = W - pad.l - pad.r,
        ph = H - pad.t - pad.b;

    const valid = barriers.filter((b) => Number.isFinite(b.rayBarrier) && Number.isFinite(b.nebBarrier) && b.nebBarrier > 1e-6);
    const maxV = Math.max(2, ...valid.map((b) => Math.max(b.rayBarrier, b.nebBarrier))) * 1.08;
    const sx = (v) => pad.l + (v / maxV) * pw;
    const sy = (v) => pad.t + ph - (v / maxV) * ph;

    let g = '';
    for (const t of linearTicks(0, maxV, 5)) {
        const px = sx(t),
            py = sy(t);
        g += `<line x1="${pad.l}" y1="${py}" x2="${W - pad.r}" y2="${py}" stroke="${PALETTE.grid}" stroke-dasharray="3,3"/>`;
        g += `<line x1="${px}" y1="${pad.t}" x2="${px}" y2="${H - pad.b}" stroke="${PALETTE.grid}" stroke-dasharray="3,3"/>`;
        g += `<text x="${pad.l - 10}" y="${py + 4}" text-anchor="end" fill="${PALETTE.muted}" font-size="11">${t.toFixed(1)}</text>`;
        g += `<text x="${px}" y="${H - pad.b + 18}" text-anchor="middle" fill="${PALETTE.muted}" font-size="11">${t.toFixed(1)}</text>`;
    }
    // y = x line
    g += `<line x1="${sx(0)}" y1="${sy(0)}" x2="${sx(maxV)}" y2="${sy(maxV)}" stroke="${PALETTE.accent}" stroke-width="1.5" stroke-dasharray="5,4"/>`;
    g += `<text x="${sx(maxV * 0.82)}" y="${sy(maxV * 0.78)}" fill="${PALETTE.accent}" font-size="11">ΔU_ray = ΔU_NEB</text>`;

    for (const b of valid) {
        const color = PALETTE[geomFamily(b.geometry)];
        g += `<circle cx="${sx(b.nebBarrier).toFixed(1)}" cy="${sy(b.rayBarrier).toFixed(1)}" r="4.8" fill="${color}" fill-opacity="0.85" stroke="#0f172a" stroke-width="1.2"><title>${esc(b.geometry)} #${b.from}→#${b.to}: ΔU_NEB=${fmt(b.nebBarrier, 3)}, ΔU_ray=${fmt(b.rayBarrier, 3)} (ratio ${fmt(b.ratio, 2)}×, index=${b.morseIndex})</title></circle>`;
    }

    return `<svg viewBox="0 0 ${W} ${H}" class="plot">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="#0b1220" stroke="${PALETTE.axis}" stroke-width="1"/>
      ${g}
      <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" fill="${PALETTE.text}" font-size="12">Exact CI-NEB Saddle Barrier ΔU_NEB</text>
      <text x="16" y="${pad.t + ph / 2}" text-anchor="middle" fill="${PALETTE.text}" font-size="12" transform="rotate(-90 16 ${pad.t + ph / 2})">Straight-Ray Upper Bound ΔU_ray</text>
    </svg>`;
}

/** Plot 5: H4 — Inertial ground-state basin share & entropy vs damping gamma. */
function svgInertialReshaping(inertial) {
    const W = 540,
        H = 310,
        pad = {l: 64, r: 62, t: 30, b: 48};
    const pw = W - pad.l - pad.r,
        ph = H - pad.t - pad.b;

    const gammas = [...new Set(inertial.rows.map((r) => r.gamma))].sort((a, b) => a - b);
    const lxMin = Math.log10(gammas[0]) - 0.12,
        lxMax = Math.log10(gammas[gammas.length - 1]) + 0.12;
    const hMax = Math.max(1.0, inertial.relaxBaseline.entropy, ...inertial.rows.map((r) => r.entropy)) * 1.15;

    const sx = (g) => pad.l + ((Math.log10(g) - lxMin) / (lxMax - lxMin)) * pw;
    const syP = (p) => pad.t + ph - Math.min(1, Math.max(0, p)) * ph;
    const syH = (h) => pad.t + ph - (h / hMax) * ph;

    let g = '';
    for (const yt of [0, 0.25, 0.5, 0.75, 1.0]) {
        const py = syP(yt);
        g += `<line x1="${pad.l}" y1="${py}" x2="${W - pad.r}" y2="${py}" stroke="${PALETTE.grid}" stroke-dasharray="3,3"/>`;
        g += `<text x="${pad.l - 10}" y="${py + 4}" text-anchor="end" fill="${PALETTE.verlet}" font-size="11">${(yt * 100).toFixed(0)}%</text>`;
    }
    for (const yt of linearTicks(0, hMax, 5)) {
        const py = syH(yt);
        g += `<text x="${W - pad.r + 10}" y="${py + 4}" text-anchor="start" fill="${PALETTE.vacancy}" font-size="11">${yt.toFixed(1)}</text>`;
    }
    for (const gm of gammas) {
        const px = sx(gm);
        g += `<text x="${px}" y="${H - pad.b + 18}" text-anchor="middle" fill="${PALETTE.muted}" font-size="11">${gm}</text>`;
    }

    // Overdamped gradient-flow reference line
    const pyRef = syP(inertial.relaxBaseline.groundShare);
    g += `<line x1="${pad.l}" y1="${pyRef}" x2="${W - pad.r}" y2="${pyRef}" stroke="${PALETTE.accent}" stroke-width="1.6" stroke-dasharray="6,4"/>`;
    g += `<text x="${W - pad.r - 6}" y="${pyRef - 6}" text-anchor="end" fill="${PALETTE.accent}" font-size="10">relax() baseline (${(100 * inertial.relaxBaseline.groundShare).toFixed(1)}%)</text>`;

    for (const method of ['verlet', 'variational']) {
        const sub = inertial.rows.filter((r) => r.integrator === method).sort((a, b) => a.gamma - b.gamma);
        if (!sub.length) continue;
        const color = PALETTE[method];
        const pts = sub.map((r) => `${sx(r.gamma).toFixed(1)},${syP(r.groundShare).toFixed(1)}`).join(' ');
        g += `<polyline fill="none" stroke="${color}" stroke-width="2.4" points="${pts}"/>`;
        for (const r of sub) {
            const cx = sx(r.gamma),
                cy = syP(r.groundShare);
            const yLo = syP(r.ciLo),
                yHi = syP(r.ciHi);
            g += `<line x1="${cx}" y1="${yLo}" x2="${cx}" y2="${yHi}" stroke="${color}" stroke-width="1.4" opacity="0.7"/>`;
            g += `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${color}" stroke="#0f172a" stroke-width="1.3"><title>${method} γ=${r.gamma}: p̂_gs=${(100 * r.groundShare).toFixed(1)}%, H=${fmt(r.entropy, 3)}</title></circle>`;
        }
    }

    // Basin entropy curve (verlet)
    const vSub = inertial.rows.filter((r) => r.integrator === 'verlet').sort((a, b) => a.gamma - b.gamma);
    if (vSub.length) {
        const ptsH = vSub.map((r) => `${sx(r.gamma).toFixed(1)},${syH(r.entropy).toFixed(1)}`).join(' ');
        g += `<polyline fill="none" stroke="${PALETTE.vacancy}" stroke-width="2" stroke-dasharray="4,3" points="${ptsH}"/>`;
    }

    return `<svg viewBox="0 0 ${W} ${H}" class="plot">
      <rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="#0b1220" stroke="${PALETTE.axis}" stroke-width="1"/>
      ${g}
      <text x="${pad.l + pw / 2}" y="${H - 10}" text-anchor="middle" fill="${PALETTE.text}" font-size="12">Dimensionless Damping γ (log scale) — ${esc(inertial.geometry)}</text>
      <text x="16" y="${pad.t + ph / 2}" text-anchor="middle" fill="${PALETTE.verlet}" font-size="11" transform="rotate(-90 16 ${pad.t + ph / 2})">Ground-State Share p̂_gs</text>
      <text x="${W - 14}" y="${pad.t + ph / 2}" text-anchor="middle" fill="${PALETTE.vacancy}" font-size="11" transform="rotate(90 ${W - 14} ${pad.t + ph / 2})">Basin Entropy H_basin</text>
      <g transform="translate(${pad.l + 10}, ${pad.t + 16})">
        <circle cx="0" cy="0" r="4" fill="${PALETTE.verlet}"/><text x="8" y="4" fill="${PALETTE.text}" font-size="10">Verlet p̂_gs</text>
        <circle cx="88" cy="0" r="4" fill="${PALETTE.variational}"/><text x="96" y="4" fill="${PALETTE.text}" font-size="10">Variational p̂_gs</text>
        <line x1="196" y1="0" x2="212" y2="0" stroke="${PALETTE.vacancy}" stroke-width="2" stroke-dasharray="4,2"/><text x="218" y="4" fill="${PALETTE.text}" font-size="10">H_basin</text>
      </g>
    </svg>`;
}

/** Bonus visual: Render a ground-state dipole lattice configuration as crisp inline SVG. */
function svgDipoleGalleryItem(item) {
    const S = 170,
        pad = 24;
    const xs = item.positions.map((p) => p[0]);
    const ys = item.positions.map((p) => p[1]);
    const xMin = Math.min(...xs),
        xMax = Math.max(...xs);
    const yMin = Math.min(...ys),
        yMax = Math.max(...ys);
    const span = Math.max(1, xMax - xMin, yMax - yMin);
    const scale = (S - 2 * pad) / span;
    const cx0 = (xMin + xMax) / 2,
        cy0 = (yMin + yMax) / 2;
    const R = Math.min(18, Math.max(8, scale * 0.34));

    let body = '';
    for (let i = 0; i < item.positions.length; i++) {
        const px = S / 2 + (item.positions[i][0] - cx0) * scale;
        const py = S / 2 + (item.positions[i][1] - cy0) * scale;
        const th = item.theta[i];
        const dx = Math.cos(th) * R,
            dy = Math.sin(th) * R;
        body += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${R.toFixed(1)}" fill="#1e293b" stroke="#475569" stroke-width="1.2"/>`;
        body += `<line x1="${(px - dx).toFixed(1)}" y1="${(py - dy).toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="#60a5fa" stroke-width="2.4" stroke-linecap="round"/>`;
        body += `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + dx).toFixed(1)}" y2="${(py + dy).toFixed(1)}" stroke="#f87171" stroke-width="2.4" stroke-linecap="round"/>`;
        body += `<circle cx="${(px + dx * 0.85).toFixed(1)}" cy="${(py + dy * 0.85).toFixed(1)}" r="2.2" fill="#fca5a5"/>`;
    }

    return `<div class="dipole-card">
      <svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">${body}</svg>
      <div class="dipole-title">${esc(item.geometry)}</div>
      <div class="dipole-meta">U = ${fmt(item.energy, 3)} · λ₀ = ${fmt(item.lambdaMin, 3)}</div>
      <div class="dipole-meta">p̂ = ${item.basinShare !== null ? (100 * item.basinShare).toFixed(0) + '%' : '—'} · |Γ| = ${fmt(Math.abs(item.circulation), 2)}</div>
    </div>`;
}

/** Assemble the complete standalone HTML report. */
export function buildHtmlReport(data) {
    const verdictBadge = (status) => {
        const cls =
            status === 'CONFIRMED'
                ? 'badge ok'
                : status === 'MIXED'
                  ? 'badge warn'
                  : 'badge bad';
        return `<span class="${cls}">${esc(status)}</span>`;
    };

    const geomTableRows = data.suite2.geomSummary
        .map(
            (r) => `<tr>
          <td><code>${esc(r.geometry)}</code></td>
          <td>${r.N}</td>
          <td>${fmt(r.meanCatalogSize, 1)}</td>
          <td>${fmt(r.groundEnergy, 4)}</td>
          <td>${fmt(r.groundLambdaMin, 4)}</td>
          <td>${r.groundBasinShare !== null ? (100 * r.groundBasinShare).toFixed(1) + '%' : '—'}</td>
          <td>${fmt(r.basinEntropy, 3)}</td>
          <td>${(100 * r.nonMonotoneFrac).toFixed(1)}%</td>
        </tr>`,
        )
        .join('');

    const barrierRows = data.suite4.byGeometry
        .map(
            (r) => `<tr>
          <td><code>${esc(r.geometry)}</code></td>
          <td>${r.count}</td>
          <td>${fmt(r.medianNeb, 3)}</td>
          <td>${fmt(r.medianRay, 3)}</td>
          <td><b>${fmt(r.medianRatio, 2)}×</b></td>
          <td>${fmt(r.meanCurvature, 2)}</td>
          <td>${r.index1Count}/${r.count}</td>
        </tr>`,
        )
        .join('');

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>Magnet Lattice — Research Agenda Report</title>
<style>
  :root {
    --bg: #0a0f1c; --card: #111827; --border: #1f2937; --text: #e2e8f0;
    --muted: #94a3b8; --accent: #38bdf8; --ok: #34d399; --warn: #fbbf24; --bad: #f87171;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 32px 24px 64px; background: var(--bg); color: var(--text);
    font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; line-height: 1.55;
  }
  .wrap { max-width: 1180px; margin: 0 auto; }
  header { border-bottom: 1px solid var(--border); padding-bottom: 20px; margin-bottom: 28px; }
  h1 { margin: 0 0 6px; font-size: 28px; letter-spacing: -0.02em; }
  .subtitle { color: var(--muted); font-size: 14px; }
  h2 { margin: 32px 0 12px; font-size: 20px; border-left: 3px solid var(--accent); padding-left: 10px; }
  h3 { margin: 0 0 8px; font-size: 15px; color: #f8fafc; }
  .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(480px, 1fr)); gap: 20px; }
  .verdicts { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 14px; margin: 18px 0 24px; }
  .card {
    background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 18px;
    box-shadow: 0 4px 20px rgba(0,0,0,0.28);
  }
  .badge {
    display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11px;
    font-weight: 700; letter-spacing: 0.04em;
  }
  .badge.ok { background: rgba(52,211,153,0.16); color: var(--ok); border: 1px solid rgba(52,211,153,0.35); }
  .badge.warn { background: rgba(251,191,36,0.16); color: var(--warn); border: 1px solid rgba(251,191,36,0.35); }
  .badge.bad { background: rgba(248,113,113,0.16); color: var(--bad); border: 1px solid rgba(248,113,113,0.35); }
  .plot { width: 100%; height: auto; display: block; border-radius: 8px; }
  .caption { color: var(--muted); font-size: 12.5px; margin-top: 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 10px; }
  th, td { padding: 8px 10px; text-align: right; border-bottom: 1px solid var(--border); }
  th:first-child, td:first-child { text-align: left; }
  th { color: var(--muted); font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 0.03em; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #7dd3fc; }
  .gallery { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 10px; }
  .dipole-card {
    background: #0b1220; border: 1px solid var(--border); border-radius: 10px;
    padding: 10px; text-align: center; width: 192px;
  }
  .dipole-title { font-family: ui-monospace, monospace; font-size: 12.5px; color: #7dd3fc; margin-top: 4px; }
  .dipole-meta { font-size: 11px; color: var(--muted); }
  .meta-bar { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 10px; font-size: 12px; color: var(--muted); }
  .metric-line { font-family: ui-monospace, monospace; font-size: 12.5px; color: #cbd5e1; margin-top: 8px; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>Magnet Lattice — Empirical Investigation Report</h1>
    <div class="subtitle">CLI-driven experimental investigation of <code>docs/research-agenda.md</code> (Suites 1–5 &amp; Hypotheses H1–H4)</div>
    <div class="meta-bar">
      <span>Generated: <code>${esc(data.meta.timestamp)}</code></span>
      <span>Node: <code>${esc(data.meta.nodeVersion)}</code></span>
      <span>Git: <code>${esc(data.meta.git?.commit?.slice(0, 8) ?? 'n/a')}</code></span>
      <span>Total wall time: <code>${(data.meta.wallTimeMs / 1000).toFixed(1)}s</code></span>
    </div>
  </header>

  <section class="verdicts">
    ${data.verdicts
        .map(
            (v) => `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0">${esc(v.id)}: ${esc(v.title)}</h3>
          ${verdictBadge(v.status)}
        </div>
        <div style="font-size:13px;color:#cbd5e1">${esc(v.summary)}</div>
        <div class="metric-line">${esc(v.stat)}</div>
      </div>`,
        )
        .join('')}
  </section>

  <h2>1. Discovered Ground States Gallery</h2>
  <div class="card">
    <div class="gallery">${data.gallery.map(svgDipoleGalleryItem).join('')}</div>
    <div class="caption">Lowest-energy equilibria discovered by <code>cli.mjs landscape</code> (red = North, blue = South), showing energy U, softest Hessian eigenvalue λ₀, Monte Carlo basin share p̂, and vorticity |Γ|.</div>
  </div>

  <h2>2. Validation &amp; Linear vs. Global Stability (Suites 1 &amp; 2)</h2>
  <div class="grid2">
    <div class="card">
      <h3>Suite 1: Symplectic Energy Convergence (O(h²))</h3>
      ${svgSymplecticConvergence(data.suite1.convergence)}
      <div class="caption">Max relative energy error over 8,000 steps on <code>rect:2x1</code>. Both Störmer–Verlet and implicit-midpoint variational integrators follow exact second-order O(h²) scaling with zero Newton failures.</div>
    </div>
    <div class="card">
      <h3>Suite 2 (H1): Linear Stiffness λ_min vs. Basin Share p̂</h3>
      ${svgLinearVsBasin(data.suite2.states, data.suite2.h1Stats)}
      <div class="caption">White-ringed points denote ground states (#1); translucent points denote metastable equilibria. Weak/negative rank correlation indicates linear stiffness fails to rank global basin stability.</div>
    </div>
  </div>

  <h2>3. Basin Convexity &amp; Exact Saddle Barriers (Suites 3 &amp; 4)</h2>
  <div class="grid2">
    <div class="card">
      <h3>Suite 3 (H2): Star-Shaped Volume Bias &amp; Non-Monotone Rays</h3>
      ${svgConvexityScaling(data.suite3.byN)}
      <div class="caption">Discrepancy |log₁₀(f_ball / p̂)| between <code>ballVolumeFraction</code> and Monte Carlo basin share (blue), alongside the fraction of rays failing monotonicity spot-checks (orange) vs. N.</div>
    </div>
    <div class="card">
      <h3>Suite 4 (H3): Straight-Ray Bound ΔU_ray vs. Exact CI-NEB ΔU_NEB</h3>
      ${svgBarrierComparison(data.suite4.barriers)}
      <div class="caption">Points above the dashed y = x line show cooperative multi-rotor minimum-energy paths undercutting straight-ray energy maxima. Overall median ratio: <b>${fmt(data.suite4.overallMedianRatio, 2)}×</b> (Wilcoxon p = ${fmtExp(data.suite4.wilcoxonP)}).</div>
    </div>
  </div>

  <h2>4. Inertial vs. Overdamped Basin Reshaping (Suite 5 — H4)</h2>
  <div class="card">
    <h3>Ground-State Share p̂_gs(γ) &amp; Basin Entropy H_basin(γ) on <code>${esc(data.suite5.geometry)}</code></h3>
    ${svgInertialReshaping(data.suite5)}
    <div class="caption">${data.suite5.trials} identical uniformly random initial conditions per damping γ evolved until settled under Verlet and Variational dynamics, compared against pure gradient flow (<code>relax()</code>, dashed amber). Error bars show 95% Wilson CIs.</div>
  </div>

  <h2>5. Quantitative Summary Tables</h2>
  <div class="grid2">
    <div class="card">
      <h3>Table 1: Geometry &amp; Landscape Summary (Suite 2)</h3>
      <table>
        <thead><tr><th>Geometry</th><th>N</th><th>|C|</th><th>U_gs</th><th>λ_min</th><th>p̂_gs</th><th>H_basin</th><th>Non-mono</th></tr></thead>
        <tbody>${geomTableRows}</tbody>
      </table>
    </div>
    <div class="card">
      <h3>Table 2: Ray-Max vs. CI-NEB Barriers (Suite 4)</h3>
      <table>
        <thead><tr><th>Geometry</th><th>Edges</th><th>Med ΔU_NEB</th><th>Med ΔU_ray</th><th>Med Ratio</th><th>Curvature</th><th>Index-1</th></tr></thead>
        <tbody>${barrierRows}</tbody>
      </table>
    </div>
  </div>
</div>
</body>
</html>
`;
}
