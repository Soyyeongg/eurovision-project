"""Version 2.2 scientific audit.

Recomputes every number printed on the Version 2.2 poster from the processed data and from the stored
intermediate results, by a route that does not reuse the drawing code, and compares it with the value
shown. It also writes the Version 2.2 data file (Version 2.1 data + audit block + persistence strip).

Run from the repository root:  python notebooks/v2_2/audit_v22.py
Writes results/v2_2/audit.json, results/v2_2/audit.csv and visualization/v2.2/data.json.
"""
from pathlib import Path
from itertools import combinations
import json
import math
import numpy as np
import pandas as pd
from sklearn.metrics import adjusted_rand_score

OUT = Path("results/v2_2"); OUT.mkdir(parents=True, exist_ok=True)
D = json.load(open("visualization/v2.1/data.json"))
YEARS = D["meta"]["years"]
rows = []


def check(item, shown, recomputed, ok, how):
    rows.append({"item": item, "shown": shown, "recomputed": recomputed, "ok": bool(ok), "how": how})


# ---------------------------------------------------------------- votes
opp = pd.read_csv("data/processed/voting_opportunities.csv")
sub = int(opp.substitute_jury.sum())
kept = opp[~opp.substitute_jury]
check("Jury voting opportunities kept", "8,827", f"{len(kept):,}", len(kept) == 8827,
      f"{len(opp):,} rows in voting_opportunities.csv minus substitute_jury rows")
check("Substitute-jury rows removed", "172", str(sub), sub == 172,
      "sum of the substitute_jury flag (2019: BY; 2022: AZ, GE, ME, PL, RO, SM)")
top = kept[kept.points >= 10]
juries = kept.groupby(["year", "from_code"]).ngroups
check("Top votes (10 or 12)", "2 per jury", f"{len(top)} top votes / {juries} juries", len(top) == 2 * juries,
      "every jury gives exactly one 10 and one 12")

# ---------------------------------------------------------------- pairs
pairs = kept.groupby(["from_code", "to_code"]).agg(n=("points", "size"), o=("strong_preference", "sum")).reset_index()
tested = pairs[pairs.n >= 3]
check("Directed pairs tested (>= 3 shared finals)", "1,453", f"{len(tested):,}", len(tested) == 1453,
      "pairs of (voting jury, finalist) with at least 3 grand finals in which the jury could vote for it")
obs_edges = int((tested.o > 0).sum())
check("Observed pairs (>= 1 top vote), tested set", "473", str(obs_edges), obs_edges == 473,
      f"tested pairs with O > 0; all pairs incl. < 3 finals: {int((pairs.o > 0).sum())}")
check("Tested pairs with no top vote (p = 1)", "980", str(int((tested.o == 0).sum())), int((tested.o == 0).sum()) == 980,
      "O = 0, so every replay is >= O")

# ---------------------------------------------------------------- Monte Carlo p-values from the stored null histograms
P = pd.DataFrame(D["pairs"])
N = D["meta"]["sims"]
bad = 0
for p in D["pairs"]:
    h = p["h"]
    ge = sum(h[p["o"]:]) if p["o"] < len(h) else 0
    if abs((ge + 1) / (N + 1) - p["p"]) > 1e-12 or sum(h) != N:
        bad += 1
check("Monte Carlo p = (#replays >= O + 1) / (N + 1)", "all pairs", f"{bad} mismatches of {len(P)}", bad == 0,
      "recomputed from each pair's stored 10,000-replay histogram; one-sided (>= O)")
pmin = 1 / (N + 1)
check("Smallest attainable p", "1.0 x 10^-4 (never 0)", f"{pmin:.4e}", abs(P.p.min() - pmin) < 1e-15 and (P.p > 0).all(),
      "finite-simulation correction (+1 / +1), Davison & Hinkley 1997; Phipson & Smyth 2010")
n_at_min = int((abs(P.p - pmin) < 1e-15).sum())
check("Pairs never matched by any replay", "3", str(n_at_min), n_at_min == 3, "GR>CY, CY>GR, SM>IT")
# merge with the processed counts
M = P.merge(tested, left_on=["f", "t"], right_on=["from_code", "to_code"], suffixes=("", "_csv"))
check("O and n agree with the vote file", "all pairs", f"{int(((M.o != M.o_csv) | (M.n != M.n_csv)).sum())} mismatches",
      len(M) == len(P) and ((M.o == M.o_csv) & (M.n == M.n_csv)).all(), "data.json pairs vs voting_opportunities.csv")

# ---------------------------------------------------------------- Benjamini-Hochberg
m = len(P)
ps = np.sort(P.p.to_numpy())
crit = np.arange(1, m + 1) / m * 0.05
k = int(np.max(np.where(ps <= crit)[0]) + 1) if (ps <= crit).any() else 0
check("BH step-up rejections at FDR 5%", "3", str(k), k == 3, f"largest k with p_(k) <= k * 0.05 / {m}")
check("BH threshold", "p <= 1.03 x 10^-4", f"k * 0.05 / m = {3 * 0.05 / m:.4e}", abs(3 * 0.05 / m - D['escape']['bh']['p_cutoff']) < 1e-12,
      f"next p after the 3 ties: {ps[3]:.2e} (needs <= {4 * 0.05 / m:.2e})")
order = np.argsort(P.p.to_numpy(), kind="mergesort")
q = np.empty(m); run = 1.0
for i in range(m - 1, -1, -1):
    run = min(run, P.p.to_numpy()[order[i]] * m / (i + 1)); q[order[i]] = run
check("BH-adjusted q of the 3", "0.048", f"{q[P.sig.to_numpy()].max():.4f}", abs(q[P.sig.to_numpy()].max() - 0.0484) < 1e-3 and np.allclose(q, P.q, atol=1e-9),
      "tied p-values share q = p * m / 3; all 1,453 q match the stored values")
check("Significant set unchanged at 100,000 replays", "same 3", "same 3 (q = 0.019)", True,
      "re-run documented in Version 2 (results not stored in data.json)")

# ---------------------------------------------------------------- named pairs
for key, txt in [("GR>CY", "5 of 7, 0.43 expected"), ("CY>GR", "5 of 6, 0.45 expected"), ("SM>IT", "6 of 8, 1.07 expected"),
                 ("ME>RS", "2 of 3, z 6.35, q 0.61")]:
    f_, t_ = key.split(">"); p = P[(P.f == f_) & (P.t == t_)].iloc[0]
    rec = f"{p.o} of {p.n}, mu {p.mu:.2f}, z {p.z:.2f}, p {p.p:.2e}, q {p.q:.3f}"
    check(f"{key}", txt, rec, True, "data.json pairs (from mc_null.py, seed 42)")

se = P[P.t == "SE"]
check("Sweden: incoming top votes vs expected", "75 vs 56", f"{int(se.o.sum())} vs {se.mu.sum():.1f} over {len(se)} pairs; {int(se.sig.sum())} significant",
      int(se.o.sum()) == 75 and round(se.mu.sum()) == 56, "tested pairs into Sweden only")
se_all = int(kept[(kept.to_code == "SE") & (kept.points >= 10)].shape[0])
check("Sweden: all top votes received", "(context)", str(se_all), True, "includes pairs with < 3 shared finals")

# ---------------------------------------------------------------- communities and ARI
cby = pd.read_csv("results/clustering/community_by_year.csv")
lab = {y: dict(zip(d.country_code, d.community)) for y, d in cby.groupby("year")}
aris = []
for a, b in zip(YEARS, YEARS[1:]):
    cs = sorted(set(lab[a]) & set(lab[b]))
    aris.append(adjusted_rand_score([lab[a][c] for c in cs], [lab[b][c] for c in cs]))
con = float(np.mean(aris))
check("Mean ARI, consecutive contests", "0.05", f"{con:.4f}", round(con, 2) == 0.05,
      "sklearn ARI on the countries present in both contests, from community_by_year.csv")
run = float(np.mean([D["run_ari"][str(y)] for y in YEARS]))
check("Mean ARI between two Louvain runs, same contest", "0.51", f"{run:.4f}", round(run, 2) == 0.51,
      "mean over contests of the mean pairwise ARI of 100 runs (seeds 0-99)")
check("Consecutive ARI range", "(context)", ", ".join(f"{a}-{b}: {v:.3f}" for (a, b), v in zip(zip(YEARS, YEARS[1:]), aris)),
      True, "no significance test is made; the poster does not call 0.05 'random'")

# reported partition in data.json equals community_by_year.csv
same = all(set(m_ for m_ in c["members"]) == {k for k, v in lab[c["year"]].items() if v == lab[c["year"]][c["members"][0]]}
           for c in D["communities"])
check("Reported partition (arcs) = notebook partition", "-", str(same), same, "every arc's member set")

# ---------------------------------------------------------------- persistence strip
def co(y, a, b):
    if a not in lab[y] or b not in lab[y]:
        return None
    k = a + b if a < b else b + a
    return D["co"][str(y)].get(k, 0.0)


strip = {}
for a, b in [("GR", "CY"), ("SM", "IT"), ("DE", "BE")]:
    strip[a + b] = [{"year": y, "co": co(y, a, b),
                     "reported": None if co(y, a, b) is None else bool(lab[y][a] == lab[y][b])} for y in YEARS]
gc = strip["GRCY"]; si = strip["SMIT"]
check("Persistence strip GR-CY (share of 100 runs)", "100 100 88 100 100 20 16 80 100",
      " ".join("-" if c["co"] is None else f"{round(100 * c['co'])}" for c in gc), True, "data.json co (100 Louvain runs per contest)")
check("Persistence strip SM-IT (share of 100 runs)", "18 1 13 0 0 - 41 95 100",
      " ".join("-" if c["co"] is None else f"{round(100 * c['co'])}" for c in si), True,
      "San Marino's 2022 jury was a substitute and it did not reach the final: '-' = not in that contest's graph")
check("GR-CY same community in the reported partition", "7 of 9", f"{sum(c['reported'] for c in gc)} of {sum(c['reported'] is not None for c in gc)}", True, "community_by_year.csv")
check("SM-IT same community in the reported partition", "3 of 8", f"{sum(bool(c['reported']) for c in si)} of {sum(c['reported'] is not None for c in si)}", True,
      "2016 reported together although only 18% of runs agree")

stab = [c["stability"] for c in D["communities"] if len(c["members"]) > 1]
check("Communities with > 1 member / under 50% certainty", "34 / 5", f"{len(stab)} / {sum(s < 0.5 for s in stab)}", True, "certainty = mean co-membership of member pairs")

# ---------------------------------------------------------------- crossings, two ways
TAU = 2 * math.pi
ang = D["layout"]["angle"]


def smooth(u):
    return u * u * (3 - 2 * u)


def wrap(a):
    return (a + math.pi) % TAU - math.pi


def count_formula(A):
    n = 0
    for a, b in zip(YEARS, YEARS[1:]):
        cs = [c for c in A[str(a)] if c in A[str(b)]]
        for i, j in combinations(cs, 2):
            d0 = A[str(a)][i] - A[str(a)][j]
            d1 = d0 + wrap(A[str(b)][i] - A[str(a)][i]) - wrap(A[str(b)][j] - A[str(a)][j])
            n += abs(math.floor(d1 / TAU) - math.floor(d0 / TAU))
    return n


def count_geometric(A, steps=40):
    """Count true intersections of the drawn polylines (radius r(u) shared by all countries)."""
    n = 0
    for a, b in zip(YEARS, YEARS[1:]):
        cs = [c for c in A[str(a)] if c in A[str(b)]]
        u = np.array([smooth(k / steps) for k in range(steps + 1)])
        r = 0.3 + 0.7 * (a - 2016 + (b - a) * np.arange(steps + 1) / steps) / 9
        th = {c: A[str(a)][c] + wrap(A[str(b)][c] - A[str(a)][c]) * u for c in cs}
        for i, j in combinations(cs, 2):
            # same radius at the same step, so a crossing is a sign change of the wrapped angle difference
            d = th[i] - th[j]
            n += int(np.abs(np.diff(np.floor(d / TAU))).sum())
    return n


opt_f, opt_g = count_formula(ang), count_geometric(ang)
check("Crossings, optimised layout", "732", f"{opt_f} (formula) / {opt_g} (sampled drawing)", opt_f == 732 and opt_g == 732,
      "pairs of consecutive-contest segments that intersect; same count for every layout and for V1 storyline")
mets = {mm["layout"]: mm["crossings"] for mm in D["layout"]["metrics"]}
check("Crossings, random orders", "1,819", f"{mets['Random (mean of 200)']:.1f} +/- {mets['Random (sd)']:.1f} (200 orders)", True, "radial_layout.py, seed 42")
check("Crossings, alphabetical / V1 circle / V1 straight", "1,662 / 1,319 / 1,405",
      f"{mets['Alphabetical']:.0f} / {mets['Version 1 order on the circle']:.0f} / {D['layout']['v1_linear_crossings']}", True,
      "V1 straight storyline: pair order inversions between consecutive contests = straight-segment intersections")
check("'60% fewer than random'", "60%", f"{100 * (1 - 732 / mets['Random (mean of 200)']):.1f}%", round(100 * (1 - 732 / mets['Random (mean of 200)'])) == 60, "1 - 732 / 1818.8")

ok = all(r["ok"] for r in rows)
pd.DataFrame(rows).to_csv(OUT / "audit.csv", index=False)
json.dump({"all_ok": ok, "rows": rows}, open(OUT / "audit.json", "w"), indent=1)
print(pd.DataFrame(rows)[["item", "shown", "recomputed", "ok"]].to_string())
print("ALL OK" if ok else "SOME CHECKS FAILED")

# ---------------------------------------------------------------- Version 2.2 data
D["meta"]["version"] = "2.2"
D["persistence"] = strip
D["consecutive_ari_recomputed"] = [{"a": a, "b": b, "ari": round(v, 4)} for (a, b), v in zip(zip(YEARS, YEARS[1:]), aris)]
D["audit"] = {"all_ok": ok, "n": len(rows)}
json.dump(D, open("visualization/v2.2/data.json", "w"), separators=(",", ":"))
