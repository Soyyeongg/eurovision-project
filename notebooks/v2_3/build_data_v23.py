"""Version 2.3 data: the Version 2.2 data file plus a check of the new vote matrix.

The vote matrix prints, for a few directed pairs, the points given in every Grand Final. This script
rebuilds each row from data/processed/voting_opportunities.csv (substitute juries removed) and checks that
its count of 10s and 12s and its number of shared finals equal O and n of the Monte Carlo test.

Run from the repository root:  python notebooks/v2_3/build_data_v23.py
Writes visualization/v2.3/data.json and results/v2_3/matrix_check.json.
"""
import json
import pandas as pd

D = json.load(open("visualization/v2.2/data.json"))
opp = pd.read_csv("data/processed/voting_opportunities.csv")
opp = opp[~opp.substitute_jury]
ROWS = ["GR>CY", "CY>GR", "SM>IT", "FI>SE"]
out = []
for k in ROWS:
    a, b = k.split(">")
    d = opp[(opp.from_code == a) & (opp.to_code == b)].sort_values("year")
    p = next(x for x in D["pairs"] if x["f"] == a and x["t"] == b)
    from_json = {y: pts for y, f, t, pts in D["votes"] if f == a and t == b}
    row = {int(r.year): int(r.points) for r in d.itertuples()}
    o, n = sum(v >= 10 for v in row.values()), len(row)
    out.append({"pair": k, "points": row, "O": o, "n": n, "O_test": p["o"], "n_test": p["n"],
                "matches_test": o == p["o"] and n == p["n"], "matches_data_json": row == from_json})
    print(k, row, "O", o, "n", n, "| test", p["o"], p["n"])
ok = all(r["matches_test"] and r["matches_data_json"] for r in out)
json.dump({"all_ok": ok, "rows": out}, open("results/v2_3/matrix_check.json", "w"), indent=1)
print("ALL OK" if ok else "MISMATCH")
D["meta"]["version"] = "2.3"
json.dump(D, open("visualization/v2.3/data.json", "w"), separators=(",", ":"))
