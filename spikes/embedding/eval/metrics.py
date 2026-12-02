"""Measures how well a set of unit vectors matches the planted themes.

Every metric here answers a question a user would ask of the map:
  - neighbour_agreement: "If I click a point, are the points next to it
    about the same thing?"
  - theme_search: "If I type a theme, do the right passages come first?"
  - written_form_mixing: "Do nynorsk and dialect answers sit among bokmål
    answers about the same thing, or off in their own corner?"
  - cluster_match: "If the tool suggests clusters, does each planted theme
    turn up as one cluster?"
"""
import numpy as np

NEIGHBOURS = 10
TOP_SHOWN = 20  # roughly what fits on a first screen of search results


def _similarities_without_same_interview(units):
    """Cosine similarities, with pairs from the same interview masked out.

    Two sentences from one person share wording and dialect, so they would
    make the map look better than it is.
    """
    sims = units.vectors @ units.vectors.T
    interview = np.array(units.interview_ids)
    sims[interview[:, None] == interview[None, :]] = -np.inf
    return sims


def _shares_theme_matrix(themes):
    codes = sorted(set().union(*themes))
    onehot = np.array([[c in t for c in codes] for t in themes], dtype=np.float32)
    return (onehot @ onehot.T) > 0


def _shares_template_matrix(units):
    codes = sorted(set().union(*units.theme_templates))
    onehot = np.array([[c in t for c in codes] for t in units.theme_templates], dtype=np.float32)
    return (onehot @ onehot.T) > 0


def neighbour_agreement(units, ignore_copies=False):
    """Share of a themed unit's 10 nearest neighbours that share a theme.

    With ignore_copies, neighbours built from the same sentence template as
    the unit do not count, so a model cannot score by spotting copies.
    """
    themed = np.array([bool(t) for t in units.themes])
    sims = _similarities_without_same_interview(units)
    allowed = np.isfinite(sims)
    if ignore_copies:
        copies = _shares_template_matrix(units)
        sims[copies] = -np.inf
        allowed &= ~copies
    shares = _shares_theme_matrix(units.themes)
    observed, chance = [], []
    for i in np.flatnonzero(themed):
        nearest = np.argsort(-sims[i])[:NEIGHBOURS]
        observed.append(shares[i, nearest].mean())
        chance.append(shares[i, allowed[i]].mean())
    observed, chance = float(np.mean(observed)), float(np.mean(chance))
    return {"observed": observed, "chance": chance, "lift": observed / chance}


def written_form_siblings(units):
    """Does a nynorsk or dialect sentence land next to its bokmål twin?

    A "twin" is a sentence from the same template in another interview,
    written in bokmål. For each sentence we rank all bokmål sentences from
    other interviews by similarity, and check whether a twin comes first.
    Bokmål sentences are checked the same way, as the reference.
    """
    forms = np.array([_form_group(f) for f in units.written_form])
    templates = np.array([-1 if t is None else t for t in units.template])
    sims = _similarities_without_same_interview(units)
    bokmal = forms == "bokmål"
    result = {}
    for form in sorted(set(forms)):
        top1, top10 = [], []
        for i in np.flatnonzero((forms == form) & (templates >= 0)):
            twins = bokmal & (templates == templates[i]) & np.isfinite(sims[i])
            if not twins.any():
                continue
            candidates = np.flatnonzero(bokmal & np.isfinite(sims[i]))
            ranked = candidates[np.argsort(-sims[i, candidates])]
            top1.append(twins[ranked[0]])
            top10.append(twins[ranked[:NEIGHBOURS]].any())
        result[form] = {"twin_is_nearest": float(np.mean(top1)), "twin_in_top10": float(np.mean(top10)),
                        "sentences": len(top1)}
    return result


def _theme_members(units, code):
    """A unit belongs to a parent theme (T4) if it has any of its sub-themes."""
    return np.array([any(t == code or t.startswith(code + ".") for t in ts) for ts in units.themes])


def _average_precision(scores, relevant):
    order = np.argsort(-scores)
    hits = relevant[order]
    if hits.sum() == 0:
        return float("nan")
    precision_at_hit = np.cumsum(hits) / (np.arange(len(hits)) + 1)
    return float(precision_at_hit[hits].mean())


def theme_search(units, queries, query_vectors):
    rows = []
    for query, vector in zip(queries, query_vectors):
        relevant = _theme_members(units, query["theme"])
        scores = units.vectors @ vector
        top = np.argsort(-scores)[:TOP_SHOWN]
        rows.append({
            "theme": query["theme"], "style": query["style"],
            "average_precision": _average_precision(scores, relevant),
            "chance": float(relevant.mean()),
            "precision_top20": float(relevant[top].mean()),
        })
    return rows


def _percentile_ranks(scores):
    """0 = best match in the whole set, 1 = worst."""
    ranks = np.empty(len(scores))
    ranks[np.argsort(-scores)] = np.arange(len(scores))
    return ranks / (len(scores) - 1)


def sentence_types_in_search(units, queries, query_vectors):
    """For sentence units: where do explicit, implicit and trap sentences land?

    For each theme we count how many true sentences there are (N), and look
    at the top N of the ranking. A good model puts explicit and implicit
    sentences there and keeps trap sentences out.
    """
    kinds = np.array(units.sentence_kinds)
    trap_for = np.array([t or "" for t in units.trap_for])
    found = {"eksplisitt": [], "implisitt": [], "felle": []}
    for query, vector in zip(queries, query_vectors):
        if query["style"] != "description":
            continue
        code = query["theme"]
        members = _theme_members(units, code)
        if members.sum() == 0:
            continue
        ranks = _percentile_ranks(units.vectors @ vector)
        cutoff = members.mean()  # top N as a share of all sentences
        found["eksplisitt"] += list(ranks[members & (kinds == "eksplisitt")] <= cutoff)
        found["implisitt"] += list(ranks[members & (kinds == "implisitt")] <= cutoff)
        is_trap = np.array([t == code or t.startswith(code + ".") for t in trap_for])
        found["felle"] += list(ranks[is_trap] <= cutoff)
    return {kind: {"share_in_top_n": float(np.mean(v)) if v else None, "count": len(v)} for kind, v in found.items()}


def written_form_mixing(units):
    """Share of a unit's neighbours written in the same form, against chance.

    1.0 means written form plays no part in where a unit lands. Higher means
    nynorsk or dialect units huddle together.
    """
    forms = np.array([_form_group(f) for f in units.written_form])
    sims = _similarities_without_same_interview(units)
    interview = np.array(units.interview_ids)
    by_form = {}
    for i in range(len(forms)):
        nearest = np.argsort(-sims[i])[:NEIGHBOURS]
        others = interview != interview[i]
        same = (forms[nearest] == forms[i]).mean()
        base = (forms[others] == forms[i]).mean()
        by_form.setdefault(forms[i], []).append((same, base))
    return {form: {"same_form_neighbours": float(np.mean([s for s, _ in v])),
                   "chance": float(np.mean([b for _, b in v])),
                   "ratio": float(np.mean([s for s, _ in v]) / np.mean([b for _, b in v]))}
            for form, v in sorted(by_form.items())}


def neighbour_agreement_by_form(units):
    forms = [_form_group(f) for f in units.written_form]
    result = {}
    for form in sorted(set(forms)):
        sims = _similarities_without_same_interview(units)
        shares = _shares_theme_matrix(units.themes)
        values = []
        for i, (f, t) in enumerate(zip(forms, units.themes)):
            if f == form and t:
                values.append(shares[i, np.argsort(-sims[i])[:NEIGHBOURS]].mean())
        result[form] = float(np.mean(values))
    return result


def _form_group(form):
    return "dialekt" if form.startswith("dialekt") else form


def _spherical_kmeans(vectors, k, seed, iterations=50):
    rng = np.random.default_rng(seed)
    centres = vectors[rng.choice(len(vectors), k, replace=False)]
    for _ in range(iterations):
        assignment = np.argmax(vectors @ centres.T, axis=1)
        for c in range(k):
            members = vectors[assignment == c]
            if len(members):
                centre = members.sum(axis=0)
                centres[c] = centre / np.linalg.norm(centre)
    return np.argmax(vectors @ centres.T, axis=1)


def cluster_match(units, theme_codes, k=15, seeds=(1, 2, 3)):
    """For each theme, the F1 score of the cluster that best matches it.

    k = 15 clusters is a little more than the 11 planted themes and
    sub-themes, as a user would likely ask for.
    """
    best_f1 = {code: [] for code in theme_codes}
    for seed in seeds:
        assignment = _spherical_kmeans(units.vectors, k, seed)
        for code in theme_codes:
            members = _theme_members(units, code)
            scores = []
            for c in range(k):
                in_cluster = assignment == c
                tp = (in_cluster & members).sum()
                if tp:
                    precision, recall = tp / in_cluster.sum(), tp / members.sum()
                    scores.append(2 * precision * recall / (precision + recall))
            best_f1[code].append(max(scores, default=0.0))
    return {code: float(np.mean(v)) for code, v in best_f1.items()}
