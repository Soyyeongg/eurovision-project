"""Alliance Orbits: a radial layout for yearly voting communities, optimised for the circle.

Run from the repository root:  python notebooks/v2/radial_layout.py
Writes results/v2/radial_layout.json and results/v2/layout_metrics.csv.

Geometry
--------
Ring t holds the countries of contest t (radius grows with the calendar year, so 2020, with no
contest, is an empty band). A fixed wedge of WEDGE degrees at 12 o'clock carries year and ARI labels.
On each ring, communities are arcs; each country takes one slot, so an arc's angle is proportional to
its size, and GAP empty slots separate neighbouring communities. Community membership is fixed (the
notebook's partition); the layout only chooses
  * the cyclic order of the communities on each ring (this also sets the ring's rotation), and
  * the order of the countries inside each community.

A trajectory between two rings turns by the signed circular displacement d = wrap(theta' - theta) in
(-pi, pi], i.e. it always takes the shorter way round. Its angle follows theta + d * s(u) with the same
easing s for every line, so two lines cross between rings exactly as many times as their angular
difference passes a multiple of 2 pi:  |floor(D1 / 2pi) - floor(D0 / 2pi)|.

Objective  J = a C/C0 + b D/D0 + g S/S0 + h B/B0
  C  crossings between consecutive rings
  D  total circular displacement |d|
  S  order flips of two countries that share a community in both years
  B  bends: change of d from one transition to the next for the same country
  C0..B0 are the means of 200 random layouts, so each term is 1 for a random layout.

Optimiser: circular barycentric sweeps (forward and backward, like a storyline sweep but with circular
means and a free cyclic rotation), then hill climbing on four moves (swap two neighbouring communities,
rotate a ring, reverse a community, swap two neighbouring countries inside a community), then simulated
annealing from that result (fixed seed) and the better of the two is kept.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(".")
OUT = ROOT / "results/v2"
OUT.mkdir(parents=True, exist_ok=True)

YEARS = [2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025]
WEDGE = np.deg2rad(22.0)
GAP = 1.6
W = dict(C=1.0, D=1.0, S=0.5, B=0.5)
TAU = 2 * np.pi
SEED = 42

com = pd.read_csv(ROOT / "results/clustering/community_by_year.csv")
GROUPS = {y: [sorted(g) for _, g in com[com.year == y].groupby("community")["country_code"]] for y in YEARS}
COUNTRIES = sorted(com.country_code.unique())
CI = {c: i for i, c in enumerate(COUNTRIES)}
N = len(COUNTRIES)


def wrap(a):
    return (a + np.pi) % TAU - np.pi


def angles(layout):
    """layout[y] = list of communities (lists of countries) in ring order -> {y: array of angles, nan if absent}."""
    out = {}
    for y in YEARS:
        gs = layout[y]
        n = sum(map(len, gs))
        units = n + GAP * (len(gs) - 1)
        step = (TAU - WEDGE) / units
        a = np.full(N, np.nan)
        u = 0.5
        for g in gs:
            for c in g:
                a[CI[c]] = WEDGE / 2 + u * step
                u += 1
            u += GAP
        out[y] = a
    return out


def comm_index():
    out = {}
    for y in YEARS:
        a = np.full(N, -1)
        for k, g in enumerate(GROUPS[y]):
            for c in g:
                a[CI[c]] = k
        out[y] = a
    return out


COMM = comm_index()
IU = np.triu_indices(N, 1)


def terms(A):
    """Raw C, D, S, B and the per-transition displacement arrays."""
    C = D = S = 0.0
    disp = []
    for a, b in zip(YEARS, YEARS[1:]):
        x, z = A[a], A[b]
        both = ~np.isnan(x) & ~np.isnan(z)
        d = np.where(both, wrap(np.nan_to_num(z) - np.nan_to_num(x)), np.nan)
        disp.append(d)
        idx = np.flatnonzero(both)
        if len(idx) < 2:
            continue
        D += np.abs(d[idx]).sum()
        xi, di = x[idx], d[idx]
        D0 = xi[:, None] - xi[None, :]
        D1 = D0 + di[:, None] - di[None, :]
        iu = np.triu_indices(len(idx), 1)
        C += np.abs(np.floor(D1[iu] / TAU) - np.floor(D0[iu] / TAU)).sum()
        ca, cb = COMM[a][idx], COMM[b][idx]
        same = (ca[:, None] == ca[None, :]) & (cb[:, None] == cb[None, :])
        s0 = np.sign(wrap(D0)); s1 = np.sign(wrap(xi[:, None] + di[:, None] - xi[None, :] - di[None, :]))
        S += ((s0 != s1) & same)[iu].sum()
    B = 0.0
    for d0, d1 in zip(disp, disp[1:]):
        m = ~np.isnan(d0) & ~np.isnan(d1)
        B += np.abs(d1[m] - d0[m]).sum()
    return dict(C=C, D=D, S=S, B=B)


def random_layout(rng):
    lay = {}
    for y in YEARS:
        gs = [list(rng.permutation(g)) for g in GROUPS[y]]
        order = rng.permutation(len(gs))
        lay[y] = [gs[i] for i in order]
    return lay


rng0 = np.random.default_rng(SEED)
t0 = time.time()
RAND = [terms(angles(random_layout(rng0))) for _ in range(200)]
t_random = (time.time() - t0) / 200
NORM = {k: float(np.mean([r[k] for r in RAND])) for k in "CDSB"}


def J(t):
    return sum(W[k] * t[k] / NORM[k] for k in "CDSB")


def cost(lay):
    return J(terms(angles(lay)))


# ----------------------------------------------------------------- barycentric sweeps
def circ_mean(v):
    v = v[~np.isnan(v)]
    return np.arctan2(np.sin(v).mean(), np.cos(v).mean()) % TAU if len(v) else np.nan


def place(y, ref):
    """Order ring y to follow reference angles ref (array, nan = unknown)."""
    gs = []
    for g in GROUPS[y]:
        r = np.array([ref[CI[c]] for c in g])
        m = circ_mean(r)
        if np.isnan(m):
            m = 0.0
        key = [wrap(ri - m) if not np.isnan(ri) else 0.0 for ri in r]
        gs.append((m, [c for _, c in sorted(zip(key, g))]))
    gs.sort(key=lambda t: t[0])
    ring = [g for _, g in gs]
    best, bestd = None, np.inf
    for k in range(len(ring)):
        cand = ring[k:] + ring[:k]
        a = angles({**{yy: GROUPS[yy] for yy in YEARS}, y: cand})[y]
        m = ~np.isnan(a) & ~np.isnan(ref)
        d = np.abs(wrap(a[m] - ref[m])).sum()
        if d < bestd:
            best, bestd = cand, d
    return best


def sweeps(n=12):
    lay = {y: [sorted(g) for g in GROUPS[y]] for y in YEARS}
    for s in range(n):
        fwd = s % 2 == 0
        order = range(1, len(YEARS)) if fwd else range(len(YEARS) - 2, -1, -1)
        for i in order:
            A = angles(lay)
            prev = A[YEARS[i - 1]] if fwd else A[YEARS[i + 1]]
            nxt = (A[YEARS[i + 1]] if i + 1 < len(YEARS) else None) if fwd else (A[YEARS[i - 1]] if i > 0 else None)
            ref = np.full(N, np.nan)
            for c in range(N):
                vals = [v for v in ([prev[c], prev[c]] + ([nxt[c]] if nxt is not None else [])) if not np.isnan(v)]
                if vals:
                    ref[c] = circ_mean(np.array(vals))
            lay[YEARS[i]] = place(YEARS[i], ref)
    return lay


# ----------------------------------------------------------------- local search
def moves(lay, y):
    ring = lay[y]
    k = len(ring)
    for i in range(k):                       # swap neighbouring communities (cyclic)
        r = list(ring); j = (i + 1) % k
        r[i], r[j] = r[j], r[i]; yield r
    for s in range(1, k):                    # rotate the ring
        yield ring[s:] + ring[:s]
    for i in range(k):                       # reverse one community
        r = list(ring); r[i] = r[i][::-1]; yield r
    for i, g in enumerate(ring):             # swap neighbours inside a community
        for j in range(len(g) - 1):
            gg = list(g); gg[j], gg[j + 1] = gg[j + 1], gg[j]
            r = list(ring); r[i] = gg; yield r


def hill(lay):
    best = cost(lay)
    improved = True
    while improved:
        improved = False
        for y in YEARS:
            for r in moves(lay, y):
                c = cost({**lay, y: r})
                if c < best - 1e-12:
                    lay, best, improved = {**lay, y: r}, c, True
    return lay, best


def anneal(lay, iters=20000, t_start=0.02, t_end=0.0005, seed=SEED):
    rng = np.random.default_rng(seed)
    cur, cc = lay, cost(lay)
    best, bc = cur, cc
    for it in range(iters):
        T = t_start * (t_end / t_start) ** (it / iters)
        y = YEARS[rng.integers(len(YEARS))]
        cand = list(moves(cur, y))
        r = cand[rng.integers(len(cand))]
        nl = {**cur, y: r}
        nc = cost(nl)
        if nc < cc or rng.random() < np.exp((cc - nc) / T):
            cur, cc = nl, nc
            if cc < bc:
                best, bc = cur, cc
    return best, bc


# ----------------------------------------------------------------- metrics
R0, R1 = 0.30, 1.0


def radius(y):
    return R0 + (R1 - R0) * (y - 2016) / (2025 - 2016)


def metrics(lay, runtime):
    A = angles(lay)
    t = terms(A)
    pairs = 0
    moves_n = 0
    length = 0.0
    keep = same = 0
    for a, b in zip(YEARS, YEARS[1:]):
        x, z = A[a], A[b]
        both = ~np.isnan(x) & ~np.isnan(z)
        moves_n += both.sum()
        d = wrap(z[both] - x[both])
        u = np.linspace(0, 1, 41)
        s = u * u * (3 - 2 * u)
        r = radius(a) + (radius(b) - radius(a)) * u
        th = x[both][:, None] + d[:, None] * s[None, :]
        px, py = r * np.cos(th), r * np.sin(th)
        length += np.hypot(np.diff(px, axis=1), np.diff(py, axis=1)).sum()
        idx = np.flatnonzero(both)
        ca, cb = COMM[a][idx], COMM[b][idx]
        iu = np.triu_indices(len(idx), 1)
        sm = ((ca[:, None] == ca[None, :]) & (cb[:, None] == cb[None, :]))[iu]
        same += sm.sum()
    return dict(crossings=int(t["C"]), mean_disp_deg=float(np.rad2deg(t["D"] / moves_n)),
                trajectory_length=float(length), order_flips=int(t["S"]),
                order_stability=float(1 - t["S"] / same), bend_deg=float(np.rad2deg(t["B"])),
                label_overlaps=label_overlaps(A), J=float(J(t)), runtime_s=float(runtime))


LABEL_R, FONT = 1.0 * 300 + 10, 9.0          # poster geometry: outer ring 300 px, 9 px labels


def label_overlaps(A):
    """Outer labels: each country is named once, radially, just outside its last ring. Count label
    boxes (rotated rectangles, approximated by their angular extent at the label radius) that overlap."""
    boxes = []
    for c in range(N):
        last = [y for y in YEARS if not np.isnan(A[y][c])][-1]
        r = radius(last) * 300 + 8
        half = (FONT * 0.62) / 2 / r          # half the label height as an angle
        length = len(COUNTRIES[c]) * FONT * 0.6
        boxes.append((A[last][c], half, r, r + length))
    n = 0
    for i in range(N):
        for j in range(i + 1, N):
            ai, hi, r0i, r1i = boxes[i]; aj, hj, r0j, r1j = boxes[j]
            if abs(wrap(ai - aj)) < hi + hj and r0i < r1j and r0j < r1i:
                n += 1
    return n


def v1_layout():
    sys.argv = ["x", str(OUT / "_tmp")]
    sys.path.insert(0, "notebooks/drafts")
    import poster_final_figures as p  # noqa: E402
    groups, countries, pos = p.storyline_layout()
    lin_cross = p.crossings(pos)
    lay = {}
    for y in YEARS:
        order = sorted(pos[y], key=pos[y].get)
        ring, cur = [], []
        cmap = {c: k for k, g in enumerate(GROUPS[y]) for c in g}
        for c in order:
            if cur and cmap[c] != cmap[cur[-1]]:
                ring.append(cur); cur = []
            cur.append(c)
        ring.append(cur)
        lay[y] = ring
    return lay, lin_cross


if __name__ == "__main__":
    rows = {}
    rng = np.random.default_rng(SEED)
    rand_m = []
    for _ in range(200):
        t1 = time.time(); lay = random_layout(rng)
        rand_m.append(metrics(lay, time.time() - t1))
    rows["Random (mean of 200)"] = {k: float(np.mean([m[k] for m in rand_m])) for k in rand_m[0]}
    rows["Random (sd)"] = {k: float(np.std([m[k] for m in rand_m])) for k in rand_m[0]}

    t1 = time.time(); alpha = {y: [sorted(g) for g in GROUPS[y]] for y in YEARS}
    rows["Alphabetical"] = metrics(alpha, time.time() - t1)

    t1 = time.time(); v1, v1_lin = v1_layout()
    rows["Version 1 order on the circle"] = metrics(v1, time.time() - t1)

    t1 = time.time(); sw = sweeps()
    rows["Circular sweeps only"] = metrics(sw, time.time() - t1)
    hl, hc = hill(sw)
    t_hill = time.time() - t1
    rows["Sweeps + hill climbing"] = metrics(hl, t_hill)
    t2 = time.time(); sa, sc = anneal(hl); sa, sc = hill(sa)
    t_sa = t_hill + time.time() - t2
    rows["Sweeps + hill climbing + annealing"] = metrics(sa, t_sa)
    final, label = (sa, "Sweeps + hill climbing + annealing") if sc < hc else (hl, "Sweeps + hill climbing")

    df = pd.DataFrame(rows).T
    df.to_csv(OUT / "layout_metrics.csv")
    pd.set_option("display.width", 200)
    print(df.round(3).to_string())
    print("Version 1 storyline (linear) crossings:", v1_lin)
    print("chosen:", label)

    A = angles(final)
    json.dump({
        "years": YEARS, "wedge_deg": float(np.rad2deg(WEDGE)), "gap_slots": GAP, "weights": W,
        "norm": NORM, "r0": R0, "chosen": label, "v1_linear_crossings": int(v1_lin),
        "rings": {str(y): final[y] for y in YEARS},
        "angle": {str(y): {COUNTRIES[i]: float(A[y][i]) for i in range(N) if not np.isnan(A[y][i])} for y in YEARS},
        "metrics": df.reset_index().rename(columns={"index": "layout"}).to_dict(orient="records"),
    }, open(OUT / "radial_layout.json", "w"), indent=1)
