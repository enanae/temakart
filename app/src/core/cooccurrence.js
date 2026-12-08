// Design round 44 (8 Dec 2026): which codes occur together. Every CAQDAS
// tool has a code co-occurrence table (ATLAS.ti Code Co-occurrence Table,
// MAXQDA Code Relations Browser, NVivo matrix coding). Here the strongest
// pairs start the Relate step, and the full table goes in the spreadsheet
// export. Two codes occur together on an answer that has both, on the
// whole answer or on any part of it. Code names only, never answer text.

// things: [{ key, answers: Set of answer ids }]. Returns the pairs that
// meet on at least one answer, most answers in both first, then the
// larger share of their answers in both (Jaccard): [{ a, b, both, jaccard }].
export function strongestPairs(things) {
  const pairs = [];
  for (let i = 0; i < things.length; i++) {
    for (let j = i + 1; j < things.length; j++) {
      const [x, y] = [things[i], things[j]];
      let both = 0;
      for (const id of x.answers) if (y.answers.has(id)) both++;
      if (!both) continue;
      const jaccard = both / (x.answers.size + y.answers.size - both);
      pairs.push({ a: x.key, b: y.key, both, jaccard });
    }
  }
  return pairs.sort((p, q) => q.both - p.both || q.jaccard - p.jaccard);
}

// The table for the export: one row and one column per code; a cell is the
// number of answers with both codes, the diagonal the answers with the code.
// codes: names; answersWith(code): answer ids.
export function cooccurrenceRows(codes, answersWith) {
  const sets = codes.map((code) => new Set(answersWith(code)));
  return [
    ['Code', ...codes],
    ...codes.map((code, i) => [code, ...sets.map((other, j) => (i === j ? sets[i].size : [...sets[i]].filter((id) => other.has(id)).length))]),
  ];
}
