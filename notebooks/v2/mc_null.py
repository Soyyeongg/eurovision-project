"""Re-run the notebook's Monte Carlo popularity null model (Section 10, run_monte_carlo_test) with the
same data, seed (42) and number of simulations (10,000), and keep, for every directed pair, the full
simulated distribution of its count of 10s and 12s (a histogram), which the notebook did not store.

Run from the repository root:  python notebooks/v2/mc_null.py
Writes results/v2/mc_null_hist.csv and checks the expected counts and p-values against
results/statistics/simulation_results.csv.
"""
from pathlib import Path
import time
import numpy as np
import pandas as pd

N_SIMULATIONS, RANDOM_SEED = 10000, 42
PAIR = ["from_code", "from_country", "to_code", "to_country"]
OUT = Path("results/v2"); OUT.mkdir(parents=True, exist_ok=True)

opp = pd.read_csv("data/processed/voting_opportunities.csv")
opp = opp[~opp["substitute_jury"]]
assert len(opp) == 8827

rates = opp.groupby(PAIR, as_index=False).agg(opportunities=("strong_preference", "size"),
                                              strong_votes=("strong_preference", "sum"))
rates["strong_preference_rate"] = rates.strong_votes / rates.opportunities
observed = rates.sort_values(["strong_preference_rate", "strong_votes", "opportunities"], ascending=False)

rng = np.random.default_rng(RANDOM_SEED)
idx = {(r.from_code, r.to_code): i for i, r in enumerate(observed.itertuples(index=False))}
n = len(observed)
obs = observed.strong_votes.to_numpy()
years = []
for year, d in opp.groupby("year"):
    fp = d.groupby("to_code")["points"].sum()
    fin, w = fp.index.to_numpy(), fp.to_numpy(dtype=float) + 1.0
    setup = []
    for v in d["from_code"].unique():
        m = fin != v
        p = w[m] / w[m].sum()
        setup.append((np.array([idx[(v, f)] for f in fin[m]]), p))
    years.append(setup)

MAXK = 10
hist = np.zeros((n, MAXK), dtype=np.int64)
exceed = np.zeros(n, dtype=np.int64)
s1 = np.zeros(n); s2 = np.zeros(n)
t0 = time.time()
rows = np.arange(n)
for _ in range(N_SIMULATIONS):
    sim = np.zeros(n, dtype=int)
    for setup in years:
        for ids, p in setup:
            sim[rng.choice(ids, size=2, replace=False, p=p)] += 1
    exceed += sim >= obs
    s1 += sim; s2 += sim ** 2
    hist[rows, sim] += 1
print("seconds", round(time.time() - t0, 1))

mu = s1 / N_SIMULATIONS
sd = np.sqrt(np.maximum(s2 / N_SIMULATIONS - mu ** 2, 0))
pv = (exceed + 1) / (N_SIMULATIONS + 1)
ref = pd.read_csv("results/statistics/simulation_results.csv").set_index(["from_code", "to_code"])
keys = list(zip(observed.from_code, observed.to_code))
r = ref.loc[keys]
print("max |mu diff|", np.abs(r.expected_strong_votes.to_numpy() - mu).max(),
      "max |sd diff|", np.abs(r.sim_std.to_numpy() - sd).max(),
      "max |p diff|", np.abs(r.p_value.to_numpy() - pv).max())
out = pd.DataFrame(hist, columns=[f"k{k}" for k in range(MAXK)])
out.insert(0, "to_code", observed.to_code.to_numpy()); out.insert(0, "from_code", observed.from_code.to_numpy())
out.to_csv(OUT / "mc_null_hist.csv", index=False)
