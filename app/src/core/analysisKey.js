// A second analysis of the same file (design round A6, 9 Dec 2026; Ane
// decided a file may be analysed with another method as a separate
// analysis). Each analysis keeps its own saved work, filed under the
// file's key plus "#analysis2", "#analysis3" and so on. What belongs to
// the file, not the analysis (how it was read, the kept copy), stays
// under the file's key, so every analysis of the file shares it.
const ANALYSIS = /#analysis(\d+)$/;

// The key of the file an analysis belongs to.
export const fileKeyOf = (key) => key.replace(ANALYSIS, '');

// 1 for the file's first analysis, then 2, 3 ...
export const analysisNumber = (key) => Number(ANALYSIS.exec(key)?.[1] ?? 1);

// The key for one more analysis of the file, after those in keys.
export function nextAnalysisKey(key, keys) {
  const file = fileKeyOf(key);
  const taken = keys.filter((k) => fileKeyOf(k) === file).map(analysisNumber);
  return `${file}#analysis${Math.max(1, ...taken) + 1}`;
}
