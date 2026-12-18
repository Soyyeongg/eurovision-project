"""Version 2.1 data file: the Version 2 data plus the readability-refined layout and the axis comparison.

Run from the repository root, after notebooks/v2/build_data.py and notebooks/v2_1/refine_layout.py:
    python notebooks/v2_1/build_data_v21.py
Writes visualization/v2.1/data.json. No statistic is recomputed here except the summaries listed below,
which are read off the Version 2 data.

Added fields
  layout_refined   angles and metrics of the focus-weighted layout (refine_layout.py)
  escape           Benjamini-Hochberg cut-off on p, the smallest attainable p, and the comparison of
                   three candidate y-axes for the Statistical Escape plot (x = z in every case)
"""
import json
from collections import Counter
from pathlib import Path

import numpy as np
from scipy.stats import spearmanr

D = json.load(open("visualization/v2.0/data.json"))
R = json.load(open("results/v2_1/radial_layout_refined.json"))
P = D["pairs"]
m = len(P)

# Benjamini-Hochberg cut-off expressed as a p-value: the largest p_(k) with p_(k) <= k/m * alpha
ps = np.sort([p["p"] for p in P])
alpha = D["meta"]["fdr"]
k = max(i + 1 for i in range(m) if ps[i] <= (i + 1) / m * alpha)
bh = {"k": int(k), "p_largest_significant": float(ps[k - 1]), "p_cutoff": float(k / m * alpha),
      "p_next": float(ps[k]), "p_min_possible": 1.0 / (D["meta"]["sims"] + 1)}

z = np.array([p["z"] for p in P])
sig = np.array([p["sig"] for p in P])
cands = {
    "n": ("Shared finals (eligible chances)", np.array([p["n"] for p in P], float)),
    "O": ("Observed 10s and 12s", np.array([p["o"] for p in P], float)),
    "p": ("Monte Carlo p-value, log scale (-log10 p)", -np.log10([p["p"] for p in P])),
}
comp = []
for key, (label, y) in cands.items():
    ys = (y - y.min()) / (y.max() - y.min())
    hi_ns = (z >= 4) & ~sig
    comp.append({
        "key": key, "label": label,
        "distinct_values": int(len(set(np.round(y, 6)))),
        "spearman_with_z": float(spearmanr(y, z)[0]),
        "significance_is_threshold": bool(ys[sig].min() > ys[~sig].max()),
        "gap_sig_vs_high_z_nonsig": float(ys[sig].min() - ys[hi_ns].max()),
        "stacked_points": int(sum(v for v in Counter(zip(np.round(z, 1), np.round(y, 2))).values() if v > 1)),
    })

D["layout_refined"] = {"angle": R["angle"], "rings": R["rings"], "metrics": R["metrics"], "w_f": R["w_f"], "focus": R["focus"]}
D["escape"] = {"bh": bh, "y_axis_comparison": comp, "chosen": "p",
               "zero_top_votes": int(sum(p["o"] == 0 for p in P))}
D["meta"]["version"] = "2.1"
out = Path("visualization/v2.1")
out.mkdir(parents=True, exist_ok=True)
json.dump(D, open(out / "data.json", "w"), separators=(",", ":"))
print(json.dumps(D["escape"], indent=1))
