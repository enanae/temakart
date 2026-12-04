// Scores a set of unit vectors against the synthetic answer key.
// A line-by-line port of ../embedding/eval/metrics.py, so the bench can run
// in the browser and send back a few numbers instead of megabytes of
// vectors. test/metrics.test.mjs checks it against the Python version.
//
// Vectors are one Float32Array per unit, L2-normalised.

export const NEIGHBOURS = 10;
export const TOP_SHOWN = 20;

const dot = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i];
  return s;
};

const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const nanMean = (xs) => mean(xs.filter((x) => !Number.isNaN(x)));
const intersects = (a, b) => a.some((x) => b.includes(x));

// Indices of the k largest values, largest first.
function topK(values, k) {
  const order = [...values.keys()].sort((a, b) => values[b] - values[a]);
  return order.slice(0, k);
}

function similarityRow(units, vectors, i, { ignoreCopies }) {
  const row = new Float64Array(vectors.length);
  const allowed = new Uint8Array(vectors.length);
  for (let j = 0; j < vectors.length; j += 1) {
    const sameInterview = units.interviewIds[j] === units.interviewIds[i];
    const copy = ignoreCopies && intersects(units.themeTemplates[i], units.themeTemplates[j]);
    if (sameInterview || copy) {
      row[j] = -Infinity;
    } else {
      row[j] = dot(vectors[i], vectors[j]);
      allowed[j] = 1;
    }
  }
  return { row, allowed };
}

// "If I click a point, are the points next to it about the same thing?"
export function neighbourAgreement(units, vectors, { ignoreCopies = false } = {}) {
  const observed = [];
  const chance = [];
  units.themes.forEach((themes, i) => {
    if (themes.length === 0) return;
    const { row, allowed } = similarityRow(units, vectors, i, { ignoreCopies });
    const shares = (j) => (intersects(themes, units.themes[j]) ? 1 : 0);
    observed.push(mean(topK(row, NEIGHBOURS).map(shares)));
    const allowedShares = [];
    allowed.forEach((ok, j) => { if (ok) allowedShares.push(shares(j)); });
    chance.push(mean(allowedShares));
  });
  const o = mean(observed);
  const c = mean(chance);
  return { observed: o, chance: c, lift: o / c };
}

const isMember = (themes, code) => themes.some((t) => t === code || t.startsWith(`${code}.`));

function averagePrecision(scores, relevant) {
  const order = topK(scores, scores.length);
  let hits = 0;
  const precisions = [];
  order.forEach((j, rank) => {
    if (relevant[j]) {
      hits += 1;
      precisions.push(hits / (rank + 1));
    }
  });
  return hits === 0 ? NaN : mean(precisions);
}

// "If I type a theme, do the right passages come first?"
export function themeSearch(units, vectors, queries, queryVectors) {
  const rows = queries.map((query, q) => {
    const relevant = units.themes.map((t) => isMember(t, query.theme));
    const scores = vectors.map((v) => dot(v, queryVectors[q]));
    const top = topK(scores, TOP_SHOWN);
    return {
      theme: query.theme,
      style: query.style,
      averagePrecision: averagePrecision(scores, relevant),
      precisionTop20: mean(top.map((j) => (relevant[j] ? 1 : 0))),
    };
  });
  const byStyle = (style, key) => nanMean(rows.filter((r) => r.style === style).map((r) => r[key]));
  return {
    meanAveragePrecision: { name: byStyle('name', 'averagePrecision'), description: byStyle('description', 'averagePrecision') },
    meanPrecisionTop20: { name: byStyle('name', 'precisionTop20'), description: byStyle('description', 'precisionTop20') },
  };
}

// For sentences: where do explicit, implicit and trap sentences land when
// searching with a theme description?
export function sentenceTypesInSearch(units, vectors, queries, queryVectors) {
  const found = { eksplisitt: [], implisitt: [], felle: [] };
  queries.forEach((query, q) => {
    if (query.style !== 'description') return;
    const members = units.themes.map((t) => isMember(t, query.theme));
    const count = members.filter(Boolean).length;
    if (count === 0) return;
    const scores = vectors.map((v) => dot(v, queryVectors[q]));
    const rank = new Float64Array(scores.length);
    topK(scores, scores.length).forEach((j, r) => { rank[j] = r / (scores.length - 1); });
    const cutoff = count / scores.length;
    units.themes.forEach((_, j) => {
      const kind = units.sentenceKinds[j];
      if (members[j] && (kind === 'eksplisitt' || kind === 'implisitt')) found[kind].push(rank[j] <= cutoff);
      const trap = units.trapFor[j] ?? '';
      if (trap === query.theme || trap.startsWith(`${query.theme}.`)) found.felle.push(rank[j] <= cutoff);
    });
  });
  return Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.length ? mean(v.map(Number)) : null]));
}

const formGroup = (form) => (form.startsWith('dialekt') ? 'dialekt' : form);

// "Do nynorsk and dialect units huddle in their own corner?" 1.0 = no.
export function writtenFormMixing(units, vectors) {
  const forms = units.writtenForm.map(formGroup);
  const byForm = {};
  forms.forEach((form, i) => {
    const { row } = similarityRow(units, vectors, i, { ignoreCopies: false });
    const same = mean(topK(row, NEIGHBOURS).map((j) => (forms[j] === form ? 1 : 0)));
    const others = forms.filter((_, j) => units.interviewIds[j] !== units.interviewIds[i]);
    const base = mean(others.map((f) => (f === form ? 1 : 0)));
    (byForm[form] ??= []).push([same, base]);
  });
  return Object.fromEntries(Object.entries(byForm).sort().map(([form, v]) => [
    form, mean(v.map(([s]) => s)) / mean(v.map(([, b]) => b)),
  ]));
}

function sphericalKmeans(vectors, starts, iterations = 50) {
  const dims = vectors[0].length;
  const centres = starts.map((s) => Float64Array.from(vectors[s]));
  const assign = () => vectors.map((v) => {
    let best = 0;
    let bestScore = -Infinity;
    centres.forEach((c, k) => {
      const s = dot(v, c);
      if (s > bestScore) { bestScore = s; best = k; }
    });
    return best;
  });
  for (let it = 0; it < iterations; it += 1) {
    const assignment = assign();
    centres.forEach((centre, k) => {
      const sum = new Float64Array(dims);
      let n = 0;
      assignment.forEach((a, i) => {
        if (a !== k) return;
        n += 1;
        for (let d = 0; d < dims; d += 1) sum[d] += vectors[i][d];
      });
      if (n === 0) return;
      const norm = Math.sqrt(dot(sum, sum));
      for (let d = 0; d < dims; d += 1) centre[d] = sum[d] / norm;
    });
  }
  return assign();
}

// "If the tool suggests clusters, does each planted theme turn up as one?"
export function clusterMatch(units, vectors, themeCodes) {
  const best = Object.fromEntries(themeCodes.map((c) => [c, []]));
  for (const starts of units.kmeansStarts) {
    const assignment = sphericalKmeans(vectors, starts);
    const k = starts.length;
    for (const code of themeCodes) {
      const members = units.themes.map((t) => isMember(t, code));
      const total = members.filter(Boolean).length;
      let bestF1 = 0;
      for (let c = 0; c < k; c += 1) {
        let tp = 0;
        let size = 0;
        assignment.forEach((a, i) => { if (a === c) { size += 1; if (members[i]) tp += 1; } });
        if (tp) {
          const p = tp / size;
          const r = tp / total;
          bestF1 = Math.max(bestF1, (2 * p * r) / (p + r));
        }
      }
      best[code].push(bestF1);
    }
  }
  const perTheme = Object.fromEntries(Object.entries(best).map(([c, v]) => [c, mean(v)]));
  return { perTheme, mean: mean(Object.values(perTheme)) };
}

// Hand-written probes: is the paraphrase closer to the anchor than the trap?
export function probeScores(probes, vectors) {
  let passed = 0;
  let passedInBokmal = 0;
  const gaps = [];
  probes.forEach((_, i) => {
    const [anchor, paraphrase, trap, paraphraseBokmal] = vectors.slice(4 * i, 4 * i + 4);
    const toTrap = dot(anchor, trap);
    if (dot(anchor, paraphrase) > toTrap) passed += 1;
    if (dot(anchor, paraphraseBokmal) > toTrap) passedInBokmal += 1;
    gaps.push(dot(anchor, paraphraseBokmal) - dot(anchor, paraphrase));
  });
  return { passed, passedInBokmal, total: probes.length, writtenFormCost: mean(gaps) };
}

export function probeTexts(probes) {
  return probes.flatMap((p) => [p.anchor, p.paraphrase, p.trap, p.paraphrase_bokmal]);
}

export function scoreKind(units, vectors, queries, queryVectors, themeCodes) {
  const result = {
    units: vectors.length,
    neighbourLift: neighbourAgreement(units, vectors).lift,
    neighbourLiftBeyondCopies: neighbourAgreement(units, vectors, { ignoreCopies: true }).lift,
    search: themeSearch(units, vectors, queries, queryVectors),
    clusterF1: clusterMatch(units, vectors, themeCodes),
    writtenFormMixing: writtenFormMixing(units, vectors),
  };
  if (units.sentenceKinds?.[0] != null) {
    result.sentenceTypesInSearch = sentenceTypesInSearch(units, vectors, queries, queryVectors);
  }
  return result;
}
