"""Version 2.1: a readability-refined variant of the Alliance Orbits layout.

Run from the repository root:  python notebooks/v2_1/refine_layout.py
Reads results/v2/radial_layout.json (the Version 2 layout), writes results/v2_1/radial_layout_refined.json
and results/v2_1/layout_refined_metrics.csv.

Why: the Version 2 objective treats every line alike, but the poster asks the reader to trace four lines
(Greece, Cyprus, San Marino, Italy). Total crossings say little about how easy those four are to follow.
This script keeps the same geometry, the same communities and the same four moves, and adds one term:

    J_r = J + w_f * (F_C / F_C0 + F_D / F_D0),   w_f = 4 (pass another value as the first argument)

  F_C  crossings in which at least one line is a focus country
  F_D  total circular displacement of the focus countries
  F_C0, F_D0  means of the same 200 random layouts used to normalise J

Hill climbing starts from the Version 2 layout, so the result can only lower J_r. Both layouts are
reported with the same metrics; nothing about community membership changes.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v2"))
import radial_layout as rl  # noqa: E402  (module import computes the random-layout normalisation)

OUT = Path("results/v2_1")
OUT.mkdir(parents=True, exist_ok=True)
FOCUS = ["GR", "CY", "SM", "IT"]
FI = np.array([rl.CI[c] for c in FOCUS])
W_F = float(sys.argv[1]) if len(sys.argv) > 1 else 4.0


def focus_terms(A):
    fc = fd = 0.0
    for a, b in zip(rl.YEARS, rl.YEARS[1:]):
        x, z = A[a], A[b]
        both = ~np.isnan(x) & ~np.isnan(z)
        idx = np.flatnonzero(both)
        d = rl.wrap(z[idx] - x[idx])
        isf = np.isin(idx, FI)
        fd += np.abs(d[isf]).sum()
        xi = x[idx]
        D0 = xi[:, None] - xi[None, :]
        D1 = D0 + d[:, None] - d[None, :]
        iu = np.triu_indices(len(idx), 1)
        cr = np.abs(np.floor(D1[iu] / rl.TAU) - np.floor(D0[iu] / rl.TAU))
        inv = isf[iu[0]] | isf[iu[1]]
        fc += cr[inv].sum()
    return dict(FC=fc, FD=fd)


rng = np.random.default_rng(rl.SEED)
RF = [focus_terms(rl.angles(rl.random_layout(rng))) for _ in range(200)]
FNORM = {k: float(np.mean([r[k] for r in RF])) for k in ("FC", "FD")}


def cost_r(lay):
    A = rl.angles(lay)
    t, ft = rl.terms(A), focus_terms(A)
    return rl.J(t) + W_F * (ft["FC"] / FNORM["FC"] + ft["FD"] / FNORM["FD"])


def hill_r(lay):
    best = cost_r(lay)
    improved = True
    while improved:
        improved = False
        for y in rl.YEARS:
            for r in rl.moves(lay, y):
                c = cost_r({**lay, y: r})
                if c < best - 1e-12:
                    lay, best, improved = {**lay, y: r}, c, True
    return lay, best


def describe(lay, runtime):
    A = rl.angles(lay)
    m = rl.metrics(lay, runtime)
    ft = focus_terms(A)
    m.update(focus_crossings=int(ft["FC"]), focus_mean_disp_deg=float(np.rad2deg(ft["FD"]) / count_focus_moves(A)),
             J_r=float(cost_r(lay)))
    return m


def count_focus_moves(A):
    n = 0
    for a, b in zip(rl.YEARS, rl.YEARS[1:]):
        n += sum(1 for i in FI if not np.isnan(A[a][i]) and not np.isnan(A[b][i]))
    return n


if __name__ == "__main__":
    V2 = json.load(open("results/v2/radial_layout.json"))
    base = {int(y): [list(g) for g in V2["rings"][y]] for y in V2["rings"]}
    rows = {"Version 2 (optimised, all lines equal)": describe(base, 0.0)}
    t0 = time.time()
    ref, _ = hill_r(base)
    rows["Version 2.1 (readability-refined)"] = describe(ref, time.time() - t0)
    rr = [describe(rl.random_layout(np.random.default_rng(1000 + i)), 0.0) for i in range(50)]
    rows["Random (mean of 50)"] = {k: float(np.mean([r[k] for r in rr])) for k in rr[0]}
    df = pd.DataFrame(rows).T
    df.to_csv(OUT / "layout_refined_metrics.csv")
    pd.set_option("display.width", 220)
    print(df[["crossings", "focus_crossings", "focus_mean_disp_deg", "mean_disp_deg", "order_stability", "J", "J_r"]].round(3).to_string())
    A = rl.angles(ref)
    json.dump({
        "focus": FOCUS, "w_f": W_F, "fnorm": FNORM,
        "rings": {str(y): ref[y] for y in rl.YEARS},
        "angle": {str(y): {rl.COUNTRIES[i]: float(A[y][i]) for i in range(rl.N) if not np.isnan(A[y][i])} for y in rl.YEARS},
        "metrics": df.reset_index().rename(columns={"index": "layout"}).to_dict(orient="records"),
    }, open(OUT / "radial_layout_refined.json", "w"), indent=1)
