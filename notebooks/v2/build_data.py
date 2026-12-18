"""One data file for the Version 2 site and poster, so both always show the same numbers.

Run from the repository root, after mc_null.py and radial_layout.py:
    python notebooks/v2/build_data.py
Writes visualization/v2.0/data.json.

Everything comes from the notebook's outputs or is recomputed from the same data:
  pairs         results/statistics/hypothesis_test_results.csv  (1,453 directed pairs with 3+ shared finals)
  null hist     results/v2/mc_null_hist.csv  (the same 10,000 simulations, seed 42, kept in full)
  communities   results/clustering/community_by_year.csv  (the notebook's partition per contest)
  co-assignment 100 Louvain runs (seeds 0-99) per contest on the same yearly jury graph
  ARI           results/clustering/community_stability.csv  (consecutive contests, shared countries)
  PageRank      results/network/pagerank_results.csv  (2016-2025)
  layout        results/v2/radial_layout.json
"""
import json
from itertools import combinations
from pathlib import Path

import networkx as nx
import numpy as np
import pandas as pd
from networkx.algorithms.community import louvain_communities
from sklearn.metrics import adjusted_rand_score

YEARS = [2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025]
OUT = Path("visualization/v2.0"); OUT.mkdir(parents=True, exist_ok=True)
R = 100

votes = pd.read_csv("data/processed/voting_opportunities.csv")
votes = votes[~votes.substitute_jury]
names = dict(zip(votes.from_code, votes.from_country)) | dict(zip(votes.to_code, votes.to_country))
tests = pd.read_csv("results/statistics/hypothesis_test_results.csv")
hist = pd.read_csv("results/v2/mc_null_hist.csv").set_index(["from_code", "to_code"])
com = pd.read_csv("results/clustering/community_by_year.csv")
ari = pd.read_csv("results/clustering/community_stability.csv")
pr = pd.read_csv("results/network/pagerank_results.csv")
pr = pr[pr.period == "2016-2025"].set_index("country_code")
lay = json.load(open("results/v2/radial_layout.json"))

# ---------------------------------------------------------------- co-assignment, 100 runs per contest
co, run_ari = {}, {}
for y in YEARS:
    t = votes[votes.year == y].assign(w=lambda d: d.points / 12)
    t = t.assign(a=t[["from_code", "to_code"]].min(axis=1), b=t[["from_code", "to_code"]].max(axis=1))
    g = nx.from_pandas_edgelist(t.groupby(["a", "b"], as_index=False)["w"].sum(), "a", "b", edge_attr="w")
    nodes = sorted(g.nodes)
    together, labels = {}, []
    for s in range(R):
        part = louvain_communities(g, weight="w", seed=s)
        lab = {c: k for k, p in enumerate(part) for c in p}
        labels.append([lab[c] for c in nodes])
        for p in part:
            for a, b in combinations(sorted(p), 2):
                together[a + b] = together.get(a + b, 0) + 1
    co[y] = {k: v / R for k, v in together.items()}
    run_ari[y] = float(np.mean([adjusted_rand_score(a, b) for a, b in combinations(labels, 2)]))
    print(y, "mean ARI between runs", round(run_ari[y], 3))


def P(y, a, b):
    a, b = sorted((a, b))
    return co[y].get(a + b, 0.0)


communities = []
for y in YEARS:
    for k, ring in enumerate(lay["rings"][str(y)]):
        pairs = list(combinations(sorted(ring), 2))
        vals = [P(y, a, b) for a, b in pairs]
        communities.append({
            "year": y, "members": ring, "size": len(ring),
            "stability": float(np.mean(vals)) if vals else None,
            "min_pair": float(np.min(vals)) if vals else None,
            "max_pair": float(np.max(vals)) if vals else None,
        })

# ---------------------------------------------------------------- pairs and null distributions
tests = tests.copy()
zero_var = int((tests.sim_std == 0).sum())
tests["z"] = np.where(tests.sim_std > 0, (tests.strong_votes - tests.expected_strong_votes) / tests.sim_std.where(tests.sim_std > 0), np.nan)
pairs = []
for r in tests.itertuples(index=False):
    h = hist.loc[(r.from_code, r.to_code)].to_numpy().tolist()
    while len(h) > 1 and h[-1] == 0:
        h.pop()
    pairs.append({"f": r.from_code, "t": r.to_code, "n": int(r.opportunities), "o": int(r.strong_votes),
                  "mu": round(float(r.expected_strong_votes), 4), "sd": round(float(r.sim_std), 4),
                  "z": None if np.isnan(r.z) else round(float(r.z), 3), "p": float(r.p_value),
                  "q": float(r.p_adjusted), "sig": bool(r.significant_fdr_05), "h": h})

# ---------------------------------------------------------------- shared layout for the gravity filter
nodes = sorted(set(tests.from_code) | set(tests.to_code))
und = {}
for r in tests.itertuples(index=False):
    k = tuple(sorted((r.from_code, r.to_code)))
    und[k] = und.get(k, 0) + r.strong_votes
G = nx.Graph()
G.add_nodes_from(nodes)
G.add_edges_from((a, b, {"weight": w, "dist": 1.0 / w}) for (a, b), w in und.items() if w > 0)
assert nx.is_connected(G)
# Kamada-Kawai stress layout: graph distance = shortest path where an edge of w top votes has length 1/w,
# so pairs that exchange many top votes sit close. Deterministic (no random seed needed).
pos = nx.kamada_kawai_layout(G, weight="dist")
# A few weakly tied countries sit far out and squeeze the rest; spread the core by taking the square root of
# each node's distance from the centre (monotone, keeps every direction and the order of distances).
cen = np.mean(list(pos.values()), axis=0)
pos = {c: cen + (p - cen) / max(np.linalg.norm(p - cen), 1e-9) * np.sqrt(np.linalg.norm(p - cen)) for c, p in pos.items()}
xs = np.array([p[0] for p in pos.values()]); ys = np.array([p[1] for p in pos.values()])
norm = lambda v, lo, hi: (v - lo) / (hi - lo)
xy = {c: [round(float(norm(pos[c][0], xs.min(), xs.max())), 4), round(float(norm(pos[c][1], ys.min(), ys.max())), 4)]
      for c in nodes}
popularity = tests.groupby("to_code").expected_strong_votes.sum()

# ---------------------------------------------------------------- winners
jury = pd.read_csv("data/processed/cleaned_votes.csv")
public = pd.read_csv("data/processed/public_opportunities.csv")
both = pd.concat([jury[["year", "to_code", "points"]], public[["year", "to_code", "points"]]])
tot = both.groupby(["year", "to_code"]).points.sum()
winners = {y: tot[y].idxmax() for y in YEARS}

countries = {c: {"name": names[c],
                 "years": [y for y in YEARS if c in lay["angle"][str(y)]],
                 "pr": round(float(pr.pagerank_raw.get(c, np.nan)), 5) if c in pr.index else None,
                 "pra": round(float(pr.pagerank_adjusted.get(c, np.nan)), 5) if c in pr.index else None,
                 "pop": round(float(popularity.get(c, 0.0)), 3),
                 "xy": xy.get(c)}
             for c in sorted(set(names) | set(com.country_code))}

v = votes[["year", "from_code", "to_code", "points"]]
data = {
    "meta": {"runs": R, "sims": 10000, "seed": 42, "fdr": 0.05, "min_opps": 3, "tested": len(pairs),
             "significant": int(tests.significant_fdr_05.sum()), "zero_variance_pairs": zero_var,
             "votes": int(len(votes)), "years": YEARS},
    "layout": {k: lay[k] for k in ["wedge_deg", "gap_slots", "weights", "r0", "chosen", "v1_linear_crossings", "rings", "angle", "metrics"]},
    "communities": communities,
    "co": {str(y): co[y] for y in YEARS},
    "run_ari": {str(y): run_ari[y] for y in YEARS},
    "ari": [{"a": int(r.year_a), "b": int(r.year_b), "ari": round(float(r.ari), 4), "n": int(r.common_countries)}
            for r in ari[ari.consecutive_contests].itertuples()],
    "pairs": pairs,
    "countries": countries,
    "winners": {str(k): v for k, v in winners.items()},
    "votes": v.to_numpy().tolist(),
}
json.dump(data, open(OUT / "data.json", "w"), separators=(",", ":"))
print("pairs", len(pairs), "significant", data["meta"]["significant"], "zero variance", zero_var,
      "size KB", (OUT / "data.json").stat().st_size // 1024)
print("mean run ARI", round(np.mean(list(run_ari.values())), 3), "mean consecutive ARI",
      round(ari[ari.consecutive_contests].ari.mean(), 3))
top = tests.sort_values("z", ascending=False).head(8)[["from_code", "to_code", "strong_votes", "expected_strong_votes", "z", "p_adjusted", "significant_fdr_05"]]
print(top.to_string())
print(tests.z.describe())
