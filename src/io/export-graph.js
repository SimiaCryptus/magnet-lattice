// Serializers for inter-basin transition graphs produced by transitionGraph().
// Pure ES6 module with no browser dependencies.

/**
 * Export a transition graph's directed edges as CSV.
 * Columns: from,to,count,barrier
 *
 * @param {{nodes: Array, edges: Array<{from:number, to:number, count:number, barrier:number|null}>}} graph
 * @returns {string}
 */
export function transitionGraphToCSV(graph) {
    const lines = ['from,to,count,barrier'];
    const edges = graph.edges.slice().sort((a, b) => a.from - b.from || a.to - b.to);
    for (const e of edges) {
        const b = Number.isFinite(e.barrier) ? e.barrier.toFixed(6) : '';
        lines.push(`${e.from},${e.to},${e.count},${b}`);
    }
    return lines.join('\n') + '\n';
}

/**
 * Export a transition graph as a Graphviz DOT digraph.
 *
 * @param {{nodes: Array<{id:number, energy:number, saddle:boolean}>, edges: Array<{from:number, to:number, count:number, barrier:number|null}>}} graph
 * @param {{name?: string}} [opts]
 * @returns {string}
 */
export function transitionGraphToDOT(graph, opts = {}) {
    const name = opts.name ?? 'MagnetLatticeTransitions';
    const lines = [
        `digraph ${name} {`,
        '  rankdir=BT;',
        '  node [shape=circle, fontname="monospace"];',
    ];

    const nodes = graph.nodes.slice().sort((a, b) => a.energy - b.energy);
    for (const nd of nodes) {
        const label = `#${nd.id}\\nU=${nd.energy.toFixed(4)}`;
        const style = nd.saddle
            ? 'style=filled, fillcolor="#8a5c66", fontcolor=white'
            : 'style=filled, fillcolor="#4f92da", fontcolor=white';
        lines.push(`  s${nd.id} [label="${label}", ${style}];`);
    }

    const hasNew = graph.edges.some((e) => e.to === 0);
    const hasSaddle = graph.edges.some((e) => e.to === -1);
    if (hasNew) lines.push('  s0 [label="new", style=dashed, color="#5fd0c0"];');
    if (hasSaddle) lines.push('  s_saddle [label="saddle", style=dashed, color="#d07a7a"];');

    const nodeRef = (id) => (id === -1 ? 's_saddle' : `s${id}`);
    const edges = graph.edges.slice().sort((a, b) => a.from - b.from || a.to - b.to);
    for (const e of edges) {
        const parts = [];
        if (Number.isFinite(e.barrier)) parts.push(`dU=${e.barrier.toFixed(3)}`);
        parts.push(`x${e.count}`);
        const penwidth = (1 + Math.log2(Math.max(1, e.count))).toFixed(2);
        lines.push(
            `  ${nodeRef(e.from)} -> ${nodeRef(e.to)} [label="${parts.join(' ')}", penwidth=${penwidth}];`,
        );
    }
    lines.push('}');
    return lines.join('\n') + '\n';
}
