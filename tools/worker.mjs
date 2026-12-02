// Worker-thread task executor for parallel `sweep` subcommand.

import {parentPort, workerData} from 'node:worker_threads';
import {runSimulate, runRelax, runLandscape} from './runner.mjs';

const {jobKind, opts, index} = workerData;

try {
    let result;
    if (jobKind === 'simulate') {
        const res = runSimulate(opts);
        result = {index, summary: res.summary, finalJSON: res.finalJSON};
    } else if (jobKind === 'relax') {
        const res = runRelax(opts);
        result = {index, modesDoc: res.modesDoc, relaxedJSON: res.relaxedJSON};
    } else if (jobKind === 'landscape') {
        const res = runLandscape(opts);
        result = {
            index,
            summary: res.summary,
            states: res.states,
            catalogJSON: res.catalogJSON,
            edgesCSV: res.edgesCSV,
            graphDOT: res.graphDOT,
        };
    } else {
        throw new Error(`Unknown sweep job kind: ${jobKind}`);
    }
    parentPort.postMessage({ok: true, result});
} catch (err) {
    parentPort.postMessage({ok: false, index, error: err?.message ?? String(err)});
}
