import {describe, it, assert, assertClose} from './harness.js';
import {createPrng, deriveSeed} from '../src/math/prng.js';
import {square, rect, ring, triangular, withVacancies, parsePreset} from '../src/model/presets.js';
import {transitionGraphToCSV, transitionGraphToDOT} from '../src/io/export-graph.js';
import {buildPairs} from '../src/model/physics.js';
import {step} from '../src/model/integrator.js';
import {ciNeb} from '../src/model/neb.js';
import {runSimulate, runRelax, runLandscape, formatRows} from '../tools/runner.mjs';

describe('prng: deterministic Mulberry32', () => {
    it('reproduces identical sequences for the same seed and stays in [0, 1)', () => {
        const a = createPrng(12345);
        const b = createPrng(12345);
        for (let i = 0; i < 100; i++) {
            const va = a();
            const vb = b();
            assert(va === vb, `mismatch at ${i}`);
            assert(va >= 0 && va < 1, `out of range: ${va}`);
        }
    });

    it('deriveSeed produces distinct uint32 sub-seeds', () => {
        const s0 = deriveSeed(42, 0);
        const s1 = deriveSeed(42, 1);
        const s2 = deriveSeed(43, 0);
        assert(s0 !== s1 && s0 !== s2 && s1 !== s2, 'sub-seeds should differ');
        assert(s0 === deriveSeed(42, 0), 'deriveSeed is deterministic');
    });
});

describe('presets: planar geometry generators', () => {
    it('builds square, rect, ring, triangular, and vacancy lattices', () => {
        assert(square(3).count === 9);
        assert(rect(4, 2).count === 8);
        const r6 = ring(6);
        assert(r6.count === 6 && r6.snap === false);
        const t3 = triangular(3);
        assert(t3.count === 9 && t3.snap === false);
        const v = withVacancies(square(3), [4]);
        assert(v.count === 8);
    });

    it('parsePreset handles all forms and vacancy modifiers', () => {
        assert(parsePreset('square:2').count === 4);
        assert(parsePreset('rect:3x2').count === 6);
        assert(parsePreset('ring:5').count === 5);
        assert(parsePreset('ring:5@2.0').count === 5);
        assert(parsePreset('tri:2').count === 4);
        assert(parsePreset('square:3:vac=0,4').count === 7);
    });
});

describe('io: transition graph CSV & DOT export', () => {
    const graph = {
        nodes: [
            {id: 1, energy: -4.0, saddle: false},
            {id: 2, energy: -2.5, saddle: true},
        ],
        edges: [
            {from: 1, to: 1, count: 4, barrier: 1.0},
            {from: 1, to: 2, count: 2, barrier: 1.5},
            {from: 1, to: -1, count: 1, barrier: null},
        ],
    };

    it('exports sorted CSV with header', () => {
        const csv = transitionGraphToCSV(graph);
        const lines = csv.trim().split('\n');
        assert(lines[0] === 'from,to,count,barrier');
        assert(lines.length === 4);
        assert(lines[1] === '1,-1,1,');
        assert(lines[2] === '1,1,4,1.000000');
    });

    it('exports valid Graphviz DOT digraph', () => {
        const dot = transitionGraphToDOT(graph);
        assert(dot.includes('digraph MagnetLatticeTransitions'));
        assert(dot.includes('s1 -> s2'));
        assert(dot.includes('s_saddle'));
    });
});

describe('integrator: variational Newton diagnostics', () => {
    it('reports convergence and iteration count via callback and opts.diagnostics', () => {
        const pairs = buildPairs(
            [
                [0, 0],
                [1, 0],
            ],
            {k: 1, m: 1},
        );
        let seen = null;
        const st = {theta: new Float64Array([0.3, -0.2]), thetaDot: new Float64Array([0, 0])};
        step(st, pairs, {I: 1, gamma: 0}, 0.01, 'variational', {
            diagnostics: (d) => {
                seen = d;
            },
        });
        assert(seen && seen.converged === true && seen.iterations >= 1);
        const res = step(st, pairs, {I: 1, gamma: 0}, 0.01, 'variational', {diagnostics: true});
        assert(res.converged === true && res.newtonIters >= 1);
    });
});

describe('cli runner: simulate, relax, landscape & formatRows', () => {
    it('runRelax reproduces exact 2-magnet ground state and modes', () => {
        const res = runRelax({preset: 'rect:2x1'});
        assertClose(res.modesDoc.energy, -2, 1e-9);
        assertClose(res.modesDoc.omega[0], 1, 1e-6);
        assertClose(res.modesDoc.omega[1], Math.sqrt(3), 1e-6);
    });

    it('runSimulate tracks energy conservation and diagnostics', () => {
        const res = runSimulate({
            preset: 'rect:2x1',
            integrator: 'variational',
            h: 0.01,
            steps: 500,
            sampleEvery: 100,
            init: 'random',
            seed: 9,
        });
        assert(res.timeseries.length === 6);
        assert(res.summary.newtonFailures === 0);
        assert(res.summary.maxAbsDE < 1e-3);
    });

    it('runLandscape is byte-for-byte deterministic for the same seed', () => {
        const a = runLandscape({
            preset: 'square:2',
            starts: 20,
            basins: true,
            randomDirs: 4,
            seed: 42,
        });
        const b = runLandscape({
            preset: 'square:2',
            starts: 20,
            basins: true,
            randomDirs: 4,
            seed: 42,
        });
        assert(formatRows(a.states, 'jsonl') === formatRows(b.states, 'jsonl'));
        assert(a.edgesCSV === b.edgesCSV);
        assert(formatRows(a.states, 'csv').startsWith('geometry,N,seed,stateId,'));
    });
});

describe('neb: climbing-image nudged elastic band', () => {
    it('finds the exact index-1 saddle (barrier = 1) for 2-magnet reversal', () => {
        const pairs = buildPairs(
            [
                [0, 0],
                [1, 0],
            ],
            {k: 1, m: 1},
        );
        const res = ciNeb(
            new Float64Array([0, 0]),
            new Float64Array([Math.PI, Math.PI]),
            pairs,
            2,
            {
                images: 15,
                maxIter: 800,
                tol: 1e-6,
                midpoint: new Float64Array([1.2, -1.2]),
            },
        );
        assertClose(res.barrier, 1.0, 1e-4, `barrier ${res.barrier}`);
        assert(res.morseIndex === 1, `expected Morse index 1, got ${res.morseIndex}`);
    });
});
