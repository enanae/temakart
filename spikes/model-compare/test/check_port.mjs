// Compares metrics.js with the Python scores written by check_port.py.
// Usage: node test/check_port.mjs KIND OUT.json  (exits 1 on a mismatch)
import { readFileSync } from 'node:fs';
import { scoreKind } from '../metrics.js';

const [kind, file] = process.argv.slice(2);
const data = JSON.parse(readFileSync(new URL('../../../test-data/embedding-bench/bench-data.json', import.meta.url)));
const { python, vectors, queryVectors } = JSON.parse(readFileSync(file));
const js = scoreKind(data.kinds[kind], vectors.map((v) => Float32Array.from(v)), data.queries, queryVectors.map((v) => Float32Array.from(v)), data.themeCodes);
const pairs = [
  ['neighbourLift', python.neighbourLift, js.neighbourLift],
  ['neighbourLiftBeyondCopies', python.neighbourLiftBeyondCopies, js.neighbourLiftBeyondCopies],
  ['mapDescription', python.mapDescription, js.search.meanAveragePrecision.description],
  ['p20Name', python.p20Name, js.search.meanPrecisionTop20.name],
  ['clusterMean', python.clusterMean, js.clusterF1.mean],
  ...Object.keys(python.mixing).map((f) => [`mixing ${f}`, python.mixing[f], js.writtenFormMixing[f]]),
  ...Object.keys(python.types ?? {}).map((t) => [`types ${t}`, python.types[t], js.sentenceTypesInSearch[t]]),
];
let bad = 0;
for (const [name, p, j] of pairs) {
  // Identical texts get identical vectors, and the two languages break such
  // ties in a different order, so allow 2 percent.
  const ok = Math.abs(p - j) <= 0.02 * Math.abs(p);
  if (!ok) bad += 1;
  console.log(`${ok ? 'ok ' : 'BAD'} ${name}: python ${p.toFixed(4)} js ${j.toFixed(4)}`);
}
process.exit(bad ? 1 : 0);
