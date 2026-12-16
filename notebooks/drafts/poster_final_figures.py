"""Final poster figures, sized for an A3 portrait poster (scales exactly to A1/A0).

Run from the repository root:
    python notebooks/drafts/poster_final_figures.py OUTPUT_DIR

Each figure is drawn at its printed size on the A3 layout and saved as SVG
(vector, for print) and PNG (300 dpi, for the notebook). Titles and captions
live on the poster, so the figures carry none.

Inputs (all written by the notebook):
    data/processed/voting_opportunities.csv
    results/clustering/community_by_year.csv
    results/statistics/hypothesis_test_results.csv
    results/statistics/public_hypothesis_test_results.csv
    results/statistics/period_hypothesis_test_results.csv
    results/clustering/community_stability.csv
    data/external/countries-50m.json  (world-atlas 2.0.2 TopoJSON, Natural Earth, public domain)

Colour carries one meaning on the whole poster: claret = Greece <-> Cyprus
(the two-way alliance), teal = San Marino -> Italy (the one-way alliance),
ink and greys = everything else.
"""
import sys
from itertools import combinations
from pathlib import Path

import json
from itertools import combinations as _comb

import matplotlib.pyplot as plt
import networkx as nx
from matplotlib.patches import FancyArrowPatch, Wedge, Polygon
from networkx.algorithms.community import louvain_communities
import numpy as np
import pandas as pd
from matplotlib.patches import FancyBboxPatch
import matplotlib.patheffects as pe

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "visualization/poster")
OUT.mkdir(parents=True, exist_ok=True)

INK = "#1a1817"
MUTED = "#5e5753"
LINE_GREY = "#cdc6c0"
BOX = "#f3eeea"
CLARET = "#990f3d"
CLARET_2 = "#e0628a"
TEAL = "#0d7680"
TEAL_2 = "#5cc2c9"

plt.rcParams.update({
    "font.family": ["Helvetica Neue", "Arial", "DejaVu Sans"],
    "font.size": 8,
    "text.color": INK,
    "svg.fonttype": "path",
    "figure.facecolor": "white",
    "savefig.facecolor": "white",
})

YEARS = [2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025]
X = {y: i + (0.8 if y > 2020 else 0) for i, y in enumerate(YEARS)}

votes = pd.read_csv("data/processed/voting_opportunities.csv")
votes = votes[~votes["substitute_jury"]]
NAMES = dict(zip(votes["from_code"], votes["from_country"])) | dict(zip(votes["to_code"], votes["to_country"]))
jury_tests = pd.read_csv("results/statistics/hypothesis_test_results.csv")
public_tests = pd.read_csv("results/statistics/public_hypothesis_test_results.csv")
communities = pd.read_csv("results/clustering/community_by_year.csv")
period_tests = pd.read_csv("results/statistics/period_hypothesis_test_results.csv")
stability = pd.read_csv("results/clustering/community_stability.csv")
PAIR_COL = {("CY", "GR"): CLARET, ("GR", "CY"): CLARET, ("SM", "IT"): TEAL}


def save(fig, name):
    fig.savefig(OUT / f"{name}.svg")
    fig.savefig(OUT / f"{name}.png", dpi=300)
    plt.close(fig)


# ---------------------------------------------------------------------------
# A. Storyline of yearly voting blocs
# ---------------------------------------------------------------------------
# Region of each country, used only to name the blocs on the storyline.
REGION = {**{c: "Nordic" for c in "SE NO DK FI IS".split()}, **{c: "Baltic" for c in "EE LV LT".split()},
          **{c: "West" for c in "GB IE FR BE NL LU DE AT CH".split()},
          **{c: "Med" for c in "IT SM ES PT MT GR CY".split()},
          **{c: "Balkan" for c in "RS HR SI BA ME MK AL BG RO MD".split()},
          **{c: "East" for c in "UA PL CZ SK HU BY RU".split()},
          **{c: "Caucasus" for c in "GE AM AZ".split()}, "IL": "Other", "AU": "Other"}
REGION_ORDER = ["West", "Nordic", "Baltic", "East", "Balkan", "Med", "Caucasus"]


def bloc_label(members):
    """Name a bloc by its main region(s): one region if it has 60% of members, two if together
    they have 60%, otherwise 'Mixed'."""
    r = pd.Series([REGION[c] for c in members]).value_counts()
    r = r[r.index != "Other"]
    if len(r) and r.iloc[0] / len(members) >= 0.6:
        return r.index[0]
    if len(r) > 1 and (r.iloc[0] + r.iloc[1]) / len(members) >= 0.6:
        return " + ".join(sorted(r.index[:2], key=REGION_ORDER.index))
    return "Mixed"


def crossings(pos):
    """Number of line crossings between consecutive contests."""
    n = 0
    for a, b in zip(YEARS, YEARS[1:]):
        cs = [c for c in pos[a] if c in pos[b]]
        for i in range(len(cs)):
            for j in range(i + 1, len(cs)):
                n += (pos[a][cs[i]] - pos[a][cs[j]]) * (pos[b][cs[i]] - pos[b][cs[j]]) < 0
    return n


def wiggles(pos):
    """Wiggle count (line segments that change height) and total wiggle height, in line units."""
    count = height = 0
    for a, b in zip(YEARS, YEARS[1:]):
        for c in pos[a]:
            if c in pos[b]:
                d = abs(pos[a][c] - pos[b][c])
                count += d > 0.5
                height += d
    return count, height


def random_layouts(groups, n=500, seed=0):
    """Orderings that keep every bloc together but are otherwise random: the baseline for the layout."""
    rng = np.random.default_rng(seed)
    for _ in range(n):
        lay = {}
        for y in YEARS:
            gs = [list(g) for g in groups[y].values()]
            rng.shuffle(gs)
            order = []
            for g in gs:
                g = list(rng.permutation(g))
                order += g
            lay[y] = {c: i for i, c in enumerate(order)}
        yield lay


def bloc_consensus(n_seeds=100):
    """Run Louvain with n_seeds seeds on each contest's jury network (same graph as the notebook) and
    return, per year, the share of runs in which two countries land in the same bloc."""
    v = votes.assign(w=votes.points / 12)
    out = {}
    for y in YEARS:
        t = v[v.year == y]
        t = t.assign(a=t[["from_code", "to_code"]].min(axis=1), b=t[["from_code", "to_code"]].max(axis=1))
        g = nx.from_pandas_edgelist(t.groupby(["a", "b"], as_index=False)["w"].sum(), "a", "b", edge_attr="w")
        together = {}
        for s in range(n_seeds):
            for com in louvain_communities(g, weight="w", seed=s):
                for a, b in _comb(sorted(com), 2):
                    together[(a, b)] = together.get((a, b), 0) + 1
        out[y] = {k: n / n_seeds for k, n in together.items()}
    return out


def residual_consensus(n_seeds=100):
    """Same as bloc_consensus, but on points left after removing popularity: each jury's 58 points are expected to
    split in proportion to each finalist's total points that year (+1); only points above that count."""
    v = votes.copy()
    total = v.groupby(["year", "to_code"]).points.sum().rename("T").reset_index()
    v = v.merge(total, on=["year", "to_code"])
    v["exp"] = 58 * (v["T"] + 1) / v.groupby(["year", "from_code"])["T"].transform(lambda t: (t + 1).sum())
    v["w"] = v.points - v.exp
    out = {}
    for y in YEARS:
        t = v[v.year == y]
        t = t.assign(a=t[["from_code", "to_code"]].min(axis=1), b=t[["from_code", "to_code"]].max(axis=1))
        e = t.groupby(["a", "b"], as_index=False)["w"].sum()
        g = nx.Graph()
        g.add_nodes_from(set(t.from_code) | set(t.to_code))
        g.add_weighted_edges_from(e.loc[e.w > 0, ["a", "b", "w"]].itertuples(index=False), weight="w")
        together = {}
        for s in range(n_seeds):
            for com in louvain_communities(g, weight="w", seed=s):
                for a, b in _comb(sorted(com), 2):
                    together[(a, b)] = together.get((a, b), 0) + 1
        out[y] = ({k: n / n_seeds for k, n in together.items()}, set(g.nodes))
    return out


def persistent_pairs(cons, min_years=6, min_share=0.6):
    """Pairs that share a bloc in most runs across the years both took part."""
    shares = {}
    for y, (together, nodes) in cons.items():
        for a, b in _comb(sorted(nodes), 2):
            shares.setdefault((a, b), []).append(together.get((a, b), 0.0))
    return sorted(((float(np.mean(v)), k) for k, v in shares.items() if len(v) >= min_years and np.mean(v) >= min_share),
                  reverse=True)


def co(cons, y, a, b):
    if a not in pos_all.get(y, {}) or b not in pos_all.get(y, {}):
        return None
    return cons[y].get(tuple(sorted((a, b))), 0.0)


pos_all = {}


def storyline_layout(gap=3.4, sweeps=12):
    """Order blocs and lines so lines stay straight and cross rarely."""
    groups = {y: communities[communities.year == y].groupby("community")["country_code"].apply(list).to_dict()
              for y in YEARS}
    countries = sorted(communities["country_code"].unique())
    pos = {}

    def layout(year, ref):
        key = lambda c: ref.get(c, 1e3)
        gs = sorted((sorted(g, key=key) for g in groups[year].values()), key=lambda g: np.mean([key(c) for c in g]))
        y, out = 0.0, {}
        for g in gs:
            for c in g:
                out[c] = y
                y += 1
            y += gap
        return out

    def nearest(c, i, step):
        j = i + step
        while 0 <= j < len(YEARS):
            if c in pos.get(YEARS[j], {}):
                return pos[YEARS[j]][c]
            j += step
        return None

    pos[YEARS[0]] = layout(YEARS[0], {c: i for i, c in enumerate(countries)})
    for sweep in range(sweeps):
        forward = sweep % 2 == 0
        order = range(1, len(YEARS)) if forward else range(len(YEARS) - 2, -1, -1)
        back = -1 if forward else 1
        for i in order:
            ref = {}
            for c in countries:
                a, b = nearest(c, i, back), nearest(c, i, -back)
                vals = [v for v in (a, a, b) if v is not None]
                if vals:
                    ref[c] = float(np.mean(vals))
            pos[YEARS[i]] = layout(YEARS[i], ref)
    return groups, countries, pos


def shared_bloc(a, b):
    piv = communities.pivot(index="country_code", columns="year", values="community")
    both = piv.loc[[a, b]].dropna(axis=1)
    return int((both.loc[a] == both.loc[b]).sum()), both.shape[1]


def contest_winners():
    """Winner of each final: most jury and public points together."""
    jury = pd.read_csv("data/processed/cleaned_votes.csv")
    public = pd.read_csv("data/processed/public_opportunities.csv")
    both = pd.concat([jury[["year", "to_country", "points"]], public[["year", "to_country", "points"]]])
    totals = both.groupby(["year", "to_country"]).points.sum()
    return {y: totals[y].idxmax() for y in YEARS}


def bloc_certainty(runs, y, members):
    """Mean share of Louvain runs in which two members of a bloc land together (1 = always)."""
    pairs = list(_comb(sorted(members), 2))
    return float(np.mean([runs[y].get(k, 0.0) for k in pairs])) if pairs else 1.0


def bloc_shade(v, lo=0.35, hi=0.95):
    """Pale for an unsure bloc, darker for a sure one."""
    t = min(max((v - lo) / (hi - lo), 0), 1)
    a, b = np.array([0xfa, 0xf7, 0xf4]) / 255, np.array([0xc4, 0xae, 0x9a]) / 255
    return tuple(a + (b - a) * t)


def fig_storyline(height=6.05):
    groups, countries, pos = storyline_layout()
    highlight = {"GR": CLARET, "CY": CLARET_2, "SM": TEAL, "IT": TEAL_2}

    fig, ax = plt.subplots(figsize=(10.86, height))
    H = 0.2
    # box shade = how surely the bloc holds: mean share of 100 Louvain runs in which two of its members share a bloc
    runs = bloc_consensus()
    for y in YEARS:
        for g in groups[y].values():
            ys = [pos[y][c] for c in g]
            ax.add_patch(FancyBboxPatch((X[y] - 0.27, min(ys) - 0.7), 0.54, max(ys) - min(ys) + 1.4,
                                        boxstyle="round,pad=0,rounding_size=0.1", fc=bloc_shade(bloc_certainty(runs, y, g)),
                                        ec="none", zorder=0))
    # key for the shade, in the empty margin under the country names on the left
    kx = X[2016] - 1.2
    ky = max(pos[2016][c] for c in ("GR", "CY", "SM", "IT")) + 7
    ax.text(kx, ky, "Box shade:\nhow sure the\nbloc is, in\n100 runs", fontsize=6.4, fontweight="bold", va="top",
            linespacing=1.15)
    for k, v in enumerate((0.9, 0.65, 0.4)):
        yy = ky + 7.2 + k * 2.4
        ax.add_patch(FancyBboxPatch((kx, yy - 0.8), 0.3, 1.6, boxstyle="round,pad=0,rounding_size=0.06",
                                    fc=bloc_shade(v), ec="none"))
        ax.text(kx + 0.38, yy, f"{round(v * 100)}%", fontsize=6.2, color=MUTED, va="center")
    for y in YEARS:
        for g in groups[y].values():
            lab = bloc_label(g)
            ax.text(X[y], min(pos[y][c] for c in g) - 1.05, lab, ha="center", va="bottom", fontsize=6.2,
                    color=MUTED if lab != "Mixed" else "#a39a94", fontstyle="italic" if lab == "Mixed" else "normal",
                    zorder=5)
    t = np.linspace(0, 1, 30)
    s = 3 * t**2 - 2 * t**3

    def draw(c, color, lw, z):
        present = [y for y in YEARS if c in pos[y]]
        for y in present:
            ax.plot([X[y] - H, X[y] + H], [pos[y][c]] * 2, color=color, lw=lw, solid_capstyle="round", zorder=z)
        for a, b in zip(present, present[1:]):
            xa, xb, ya, yb = X[a] + H, X[b] - H, pos[a][c], pos[b][c]
            ls = "-" if YEARS.index(b) - YEARS.index(a) == 1 else (0, (1, 1.4))
            ax.plot(xa + (xb - xa) * t, ya + (yb - ya) * s, color=color, lw=lw, ls=ls, zorder=z,
                    solid_capstyle="round")

    for c in countries:
        if c not in highlight:
            draw(c, "#ddd6d0", 0.5, 1)
    for c, col in highlight.items():
        draw(c, col, 2.4, 3)

    # end labels, nudged apart where two highlighted lines end close together
    for side in (-1, 1):
        ends = []
        for c in highlight:
            present = [y for y in YEARS if c in pos[y]]
            y = present[0] if side == -1 else present[-1]
            ends.append([pos[y][c], c, y])
        ends.sort()
        for k in range(1, len(ends)):
            if ends[k][0] - ends[k - 1][0] < 1.6:
                ends[k][0] = ends[k - 1][0] + 1.6
        for label_y, c, y in ends:
            ax.text(X[y] + side * (H + 0.17), label_y, NAMES[c], ha="left" if side == 1 else "right",
                    va="center", fontsize=9, fontweight="bold", color=highlight[c])

    # year, and the contest winner (jury and public points together) under it
    top = -5.0
    win = contest_winners()
    for y in YEARS:
        ax.text(X[y], top, str(y), ha="center", va="bottom", fontsize=9, fontweight="bold")
        ax.text(X[y], top + 2.1, f"won: {win[y]}", ha="center", va="bottom", fontsize=6.4, color=INK)
    ax.text((X[2019] + X[2021]) / 2, top + 2.1, "2020\nno contest", ha="center", va="bottom", fontsize=7,
            color=MUTED)

    # numbered story markers, explained in the poster caption
    def marker(n, x, y):
        ax.scatter([x], [y], s=95, color=INK, edgecolors="white", linewidths=1.0, zorder=9)
        ax.text(x, y, str(n), ha="center", va="center", fontsize=7, fontweight="bold", color="white", zorder=10)
    marker(1, X[2022], pos[2022]["GR"] - 2.4)
    marker(2, X[2024], max(pos[2024]["SM"], pos[2024]["IT"]) + 2.6)

    # reading guide on the chart itself, pointing at a box Greece and Cyprus share
    gy = (pos[2021]["GR"] + pos[2021]["CY"]) / 2
    ax.annotate("Same box =\nsame bloc that year.\nHeight means nothing.",
                xy=(X[2021] - 0.29, gy), xytext=((X[2019] + X[2021]) / 2, gy - 22),
                ha="center", va="center", fontsize=6.6, color=INK, linespacing=1.15, zorder=8,
                bbox=dict(boxstyle="round,pad=0.3", fc="white", ec=MUTED, lw=0.5, alpha=0.92),
                arrowprops=dict(arrowstyle="-|>", color=INK, lw=0.7, shrinkA=2, shrinkB=1,
                                connectionstyle="arc3,rad=0.25", mutation_scale=6))

    # uncertainty rows: share of 100 Louvain runs in which each alliance pair shares a bloc
    bottom = max(max(p.values()) for p in pos.values())
    pos_all.update(pos)
    cons = runs
    r0 = bottom + 4.4
    ax.text(X[2016] - 1.2, r0 - 2.3, "Same bloc in how many of 100 Louvain runs?", ha="left", va="center",
            fontsize=7.5, fontweight="bold")
    for k, (a, b, col, name) in enumerate([("GR", "CY", CLARET, "Greece\u2013Cyprus"),
                                            ("SM", "IT", TEAL, "San Marino\u2013Italy")]):
        yy = r0 + k * 2.6
        ax.text(X[2016] - 0.24, yy, name, ha="right", va="center", fontsize=6.8, fontweight="bold", color=col)
        for y in YEARS:
            v = co(cons, y, a, b)
            if v is None:
                ax.text(X[y], yy, "\u2013", ha="center", va="center", fontsize=7, color=MUTED)
                continue
            bw, bh = 0.34, 1.5
            ax.add_patch(plt.Rectangle((X[y] - bw / 2, yy - bh / 2), bw, bh, fc="white", ec=col, lw=0.7, zorder=3))
            ax.add_patch(plt.Rectangle((X[y] - bw / 2, yy - bh / 2), bw * v, bh, fc=col, ec="none", zorder=4))
            ax.text(X[y] + bw / 2 + 0.05, yy, f"{round(v * 100)}%", ha="left", va="center", fontsize=6.8,
                    color=MUTED)
    # similarity strip: each year's blocs against the year before (ARI, 1 = identical)
    s0, sh = r0 + 2 * 2.6 + 0.6, 4.2
    cons = stability[stability.consecutive_contests]
    ax.text(X[2016] - 1.2, s0 + sh * 0.5, "Same blocs as\nthe year before?", ha="left", va="center", fontsize=8,
            fontweight="bold", linespacing=1.1)
    for r in cons.itertuples():
        xm, v = (X[r.year_a] + X[r.year_b]) / 2, max(0.0, r.ari)
        ax.add_patch(plt.Rectangle((xm - 0.09, s0), 0.18, sh, fc="none", ec=LINE_GREY, lw=0.8))
        ax.add_patch(plt.Rectangle((xm - 0.09, s0 + sh * (1 - v)), 0.18, sh * v, fc=INK, ec="none"))
        ax.text(xm, s0 + sh + 1.3, f"{r.ari:.2f}".replace("-", "\u2212"), ha="center", va="center", fontsize=7,
                color=MUTED)
    ax.text(X[2025] + 0.32, s0 + 0.3, "1 = identical", fontsize=6.5, color=MUTED, va="center")
    ax.text(X[2025] + 0.32, s0 + sh - 0.3, "0 = no match", fontsize=6.5, color=MUTED, va="center")

    ax.set_xlim(X[2016] - 1.25, X[2025] + 1.05)
    ax.set_ylim(s0 + sh + 2.4, top - 3.2)
    ax.axis("off")
    fig.subplots_adjust(left=0.005, right=0.995, top=0.995, bottom=0.005)
    save(fig, "poster_a_storyline")


# ---------------------------------------------------------------------------
# B. Beyond chance, with the real votes
# ---------------------------------------------------------------------------
PAIRS = [
    ("CY", "GR", True, "Beyond chance, both ways"),
    ("GR", "CY", True, "Beyond chance, both ways"),
    ("SM", "IT", True, "Beyond chance, one way"),
    ("FI", "SE", False, "Unusual, but not proven"),
    ("AZ", "RU", False, "Only 3 chances: too few to tell"),
]


def fig_beyond_chance(width=5.75, height=3.0):
    fig = plt.figure(figsize=(width, height))
    ax = fig.add_axes([0.255, 0.02, 0.535, 0.9])
    bx = fig.add_axes([0.815, 0.02, 0.18, 0.9], sharey=ax)

    for row, (f, t, sig, note) in enumerate(PAIRS):
        pts = votes[(votes.from_code == f) & (votes.to_code == t)].set_index("year")["points"]
        r = jury_tests[(jury_tests.from_code == f) & (jury_tests.to_code == t)].iloc[0]
        col = PAIR_COL.get((f, t), MUTED)
        for y in YEARS:
            if y not in pts.index:
                ax.scatter(X[y], row, s=3, color=LINE_GREY, zorder=2)
                continue
            p = int(pts[y])
            strong = p >= 10
            ax.scatter(X[y], row, s=165, color=col if strong else "white", edgecolor=col if strong else LINE_GREY,
                       lw=0.9, zorder=2)
            ax.text(X[y], row, str(p), ha="center", va="center", fontsize=7, fontweight="bold",
                    color="white" if strong else MUTED, zorder=3)
        ax.text(-0.75, row - 0.13, f"{NAMES[f]} → {NAMES[t]}", ha="right", va="center", fontsize=8.5,
                fontweight="bold", color=PAIR_COL.get((f, t), INK))
        ax.text(-0.75, row + 0.24, note, ha="right", va="center", fontsize=6.5, color=col)

        bx.barh(row - 0.16, r.strong_votes, height=0.27, color=col)
        bx.barh(row + 0.16, r.expected_strong_votes, height=0.27, color="white", edgecolor=MUTED, hatch="/////",
                lw=0.6)
        bx.text(r.strong_votes + 0.2, row - 0.16, f"{int(r.strong_votes)} of {int(r.opportunities)}", va="center",
                fontsize=7.5, fontweight="bold", color=col)
        bx.text(r.expected_strong_votes + 0.2, row + 0.16, f"{r.expected_strong_votes:.1f} of {int(r.opportunities)}",
                va="center", fontsize=7.5, color=MUTED)

    for y in YEARS:
        ax.text(X[y], -0.72, str(y), ha="center", fontsize=7.5, fontweight="bold")
    ax.text((X[2019] + X[2021]) / 2, -0.72, "2020", ha="center", fontsize=6.5, color=MUTED)
    ax.set_xlim(-0.5, X[2025] + 0.5)
    ax.set_ylim(len(PAIRS) - 0.45, -1.25)
    ax.axis("off")

    bx.set_xlim(0, 9.8)
    bx.axis("off")
    bx.text(0, -1.06, "10s and 12s", fontsize=7.5, fontweight="bold")
    bx.text(0, -0.95, "solid = actual\nhatched = popularity alone", fontsize=6.2, color=MUTED, va="top", linespacing=1.15)
    save(fig, "poster_b_beyond_chance")


# ---------------------------------------------------------------------------
# C. Do alliances last? First half against second half
# ---------------------------------------------------------------------------
def period_rates():
    a = period_tests[period_tests.period == "2016-2019"].set_index(["from_code", "to_code"])
    b = period_tests[period_tests.period == "2021-2025"].set_index(["from_code", "to_code"])
    j = a.join(b, lsuffix="_a", rsuffix="_b", how="inner")
    j = j[(j.opportunities_a >= 3) & (j.opportunities_b >= 3)].copy()
    j["ra"] = j.strong_votes_a / j.opportunities_a
    j["rb"] = j.strong_votes_b / j.opportunities_b
    return j.reset_index()


def fig_slope():
    j = period_rates()
    ally, rest = j[j.ra >= 0.5], j[j.ra < 0.5]
    fig, ax = plt.subplots(figsize=(7.1, 2.3))
    xl, xr = 0.0, 1.0
    for (ra, rb), g in rest.groupby(["ra", "rb"]):
        ax.plot([xl, xr], [ra, rb], color="#e4ded9", lw=min(5, 0.5 * np.sqrt(len(g)) + 0.3), zorder=1,
                solid_capstyle="round")
    for (ra, rb), g in ally.groupby(["ra", "rb"]):
        keys = list(zip(g.from_code, g.to_code))
        col = next((PAIR_COL[k] for k in keys if k in PAIR_COL), INK if rb >= 0.5 else "#8a807a")
        ax.plot([xl, xr], [ra, rb], color=col, lw=1.3 + 0.7 * (len(g) - 1), zorder=3 if rb >= 0.5 else 2,
                solid_capstyle="round")
        ax.scatter([xl, xr], [ra, rb], s=10, color=col, zorder=4)
    ax.plot([xl, xr], [0.5, 0.5], color=MUTED, lw=0.6, ls=(0, (2, 2.5)), zorder=0)
    ax.text(0.5, 0.515, "half the finals", ha="center", va="bottom", fontsize=6.5, color=MUTED)
    for x in (xl, xr):
        ax.plot([x, x], [0, 1], color=INK, lw=0.8, zorder=0)
    for t in (0, 0.25, 0.5, 0.75, 1):
        ax.text(xl - 0.03, t, f"{int(t * 100)}%", ha="right", va="center", fontsize=7, color=MUTED)
    ax.text(xl, 1.13, "2016\u20132019", ha="center", fontsize=8.5, fontweight="bold")
    ax.text(xr, 1.13, "2021\u20132025", ha="center", fontsize=8.5, fontweight="bold")
    for ra, k in ally.groupby("ra").size().items():
        ka, na = ally[ally.ra == ra].iloc[0][["strong_votes_a", "opportunities_a"]].astype(int)
        ax.text(xl - 0.17, ra, f"{k} pairs\n{ka} of {na} finals", ha="right", va="center", fontsize=7,
                fontweight="bold", linespacing=1.15)
    # right labels, one per end point, grouped by receiving country
    prev = None
    for rb, g in sorted(ally.groupby("rb"), key=lambda kv: -kv[0]):
        ly = rb if prev is None else min(rb, prev - 0.085)   # keep labels apart
        prev = ly
        parts, cols = [], []
        for t, gg in g.groupby("to_code", sort=False):
            parts.append(f"{NAMES[gg.from_code.iloc[0]]} \u2192 {NAMES[t]}" if len(gg) == 1
                         else f"{len(gg)} juries \u2192 {NAMES[t]}")
            cols.append(PAIR_COL.get((gg.from_code.iloc[0], t), INK) if len(gg) == 1 else INK)
        col = next((c for c in cols if c != INK), INK)
        r0 = g.iloc[0]
        parts[-1] += f"  ({int(r0.strong_votes_b)} of {int(r0.opportunities_b)})"
        ax.text(xr + 0.03, ly, " \u00b7 ".join(parts), va="center", fontsize=7.5,
                fontweight="bold" if rb >= 0.5 else "normal", color=col)
    ax.set_xlim(-0.42, 1.95)
    ax.set_ylim(-0.08, 1.22)
    ax.axis("off")
    fig.subplots_adjust(left=0.005, right=0.995, top=0.995, bottom=0.005)
    save(fig, "poster_c_alliances_over_time")
    held = ally[ally.rb >= 0.5]
    print(f"early allies {len(ally)}, held {len(held)}: {list(zip(held.from_code, held.to_code))}; "
          f"to SE/IT {ally.to_code.isin(['SE', 'IT']).sum()}; corr {j[['ra', 'rb']].corr().iloc[0, 1]:.2f}")


# ---------------------------------------------------------------------------
# D. Map: which strong jury pairs held, faded or appeared between the halves
# ---------------------------------------------------------------------------
CAPITAL = {"PT": (-9.14, 38.72), "ES": (-3.70, 40.42), "FR": (2.35, 48.86), "GB": (-0.13, 51.51), "IE": (-6.26, 53.35),
           "BE": (4.35, 50.85), "NL": (4.90, 52.37), "LU": (6.13, 49.61), "DE": (13.40, 52.52), "AT": (16.37, 48.21),
           "CH": (7.45, 46.95), "DK": (12.57, 55.68), "SE": (18.07, 59.33), "NO": (10.75, 59.91), "FI": (24.94, 60.17),
           "IS": (-21.9, 64.15), "EE": (24.75, 59.44), "LV": (24.11, 56.95), "LT": (25.28, 54.69), "PL": (21.01, 52.23),
           "CZ": (14.44, 50.08), "HU": (19.04, 47.50), "SI": (14.51, 46.06), "HR": (15.98, 45.81), "RS": (20.45, 44.79),
           "ME": (19.26, 42.43), "MK": (21.43, 41.99), "AL": (19.82, 41.33), "IT": (12.50, 41.90), "SM": (12.45, 43.94),
           "MT": (14.51, 35.90), "GR": (23.73, 37.98), "CY": (33.36, 35.17), "IL": (35.21, 31.77), "RO": (26.10, 44.43),
           "MD": (28.86, 47.01), "UA": (30.52, 50.45), "GE": (44.79, 41.72), "AM": (44.51, 40.18), "AZ": (49.87, 40.41),
           "BG": (23.32, 42.70), "BY": (27.56, 53.90), "RU": (37.62, 55.75), "AU": (-15.0, 36.5)}  # Australia: drawn in the Atlantic
LON0, LAT0 = 17.0, 50.0


def proj(lon, lat):
    return (lon - LON0) * np.cos(np.radians(LAT0)), lat


def topo_polygons(path="data/external/countries-50m.json"):
    t = json.load(open(path))
    sx, sy = t["transform"]["scale"]
    tx, ty = t["transform"]["translate"]
    arcs = []
    for arc in t["arcs"]:
        x = y = 0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)

    def ring(idx):
        pts = []
        for i in idx:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            pts += a[1:] if pts else a
        return pts

    for g in t["objects"]["countries"]["geometries"]:
        polys = [g["arcs"]] if g["type"] == "Polygon" else g.get("arcs", []) if g["type"] == "MultiPolygon" else []
        for poly in polys:
            yield ring(poly[0])


BLUE = "#3b5ba5"
DRAW_AT = {"IS": (-13.5, 61.0)}  # Iceland drawn in the Atlantic, like Australia
MAP_LABEL = {"AU": (0, -1.2), "AZ": (0, -1.1), "NL": (-0.5, 0.45), "BE": (-0.5, -0.65),
             "NO": (-0.5, 0.25), "HR": (0.55, -0.45), "AM": (-0.55, -0.3), "MK": (0.5, 0.05), "RS": (0.55, 0.35)}  # manual label offsets (map units) where the automatic placement collides


def fig_change_map(width=4.4, height=3.5):
    j = period_rates()
    strong = j[(j.ra >= 0.5) | (j.rb >= 0.5)].copy()
    strong["kind"] = np.where(strong.ra >= 0.5, np.where(strong.rb >= 0.5, "held", "faded"), "new")
    fig, ax = plt.subplots(figsize=(width, height))
    for ring_pts in topo_polygons():
        lon = np.array([p[0] for p in ring_pts])
        lat = np.array([p[1] for p in ring_pts])
        if lon.max() < -25 or lon.min() > 60 or lat.max() < 25 or lat.min() > 75:
            continue
        x, y = proj(lon, lat)
        ax.add_patch(Polygon(np.c_[x, y], closed=True, fc="#efeae6", ec="white", lw=0.35, zorder=0))
    NEW = "#c9781a"
    style = {"faded": dict(color="#b4aaa4", lw=0.9, ls=(0, (2.5, 2)), z=2),
             "new": dict(color=NEW, lw=1.3, ls="-", z=3),
             "held": dict(color=INK, lw=2.2, ls="-", z=4)}
    for kind in ("faded", "new", "held"):
        for r in strong[strong.kind == kind].itertuples():
            st = style[kind]
            col = PAIR_COL.get((r.from_code, r.to_code), st["color"])
            a, b = proj(*CAPITAL[r.from_code]), proj(*CAPITAL[r.to_code])
            ax.add_patch(FancyArrowPatch(a, b, connectionstyle="arc3,rad=0.22", arrowstyle="-|>",
                                         mutation_scale=7 if kind != "held" else 9, lw=st["lw"], color=col,
                                         linestyle=st["ls"], shrinkA=2.5, shrinkB=3, zorder=st["z"]))
    # a dot on every capital at an arrow end, and its name next to it, pushed away from its arrows
    hubs = strong.to_code.value_counts()
    halo = [pe.withStroke(linewidth=2.4, foreground="white")]
    ends = sorted(set(strong.from_code) | set(strong.to_code))
    colour = {"GR": CLARET, "CY": CLARET, "SM": TEAL, "IT": INK, "SE": INK, "FI": INK}
    for c in ends:
        x, y = proj(*CAPITAL[c])
        if c in ("SE", "IT"):
            ax.scatter([x], [y], s=30, color=INK, zorder=6)
            continue
        ax.scatter([x], [y], s=7, color=colour.get(c, "#6b625d"), zorder=6)
        others = [proj(*CAPITAL[o]) for o in pd.concat([strong.loc[strong.from_code == c, "to_code"],
                                                          strong.loc[strong.to_code == c, "from_code"]])]
        vx = np.mean([x - ox for ox, _ in others])
        vy = np.mean([y - oy for _, oy in others])
        n = np.hypot(vx, vy) or 1
        dx, dy = MAP_LABEL.get(c, (0.75 * vx / n, 0.75 * vy / n))
        ha = "left" if dx > 0.25 else "right" if dx < -0.25 else "center"
        big = c in colour
        ax.text(x + dx, y + dy, "Australia" if c == "AU" else NAMES[c], ha=ha, va="center",
                fontsize=7 if big else 5.8, fontweight="bold" if big else "normal",
                color=colour.get(c, "#6b625d"), zorder=7, path_effects=halo)
    for c, (nx, ny, nha), (cx, cy, cha) in (("SE", (-0.6, 0.9, "right"), (0.6, -0.35, "left")),
                                             ("IT", (0.6, -0.2, "left"), (0.6, -0.35, "left"))):
        x, y = proj(*CAPITAL[c])
        ax.text(x + nx, y + ny, NAMES[c], fontsize=8.5, fontweight="bold", ha=nha, va="bottom", zorder=7,
                path_effects=halo)
        ax.text(x + cx, y + cy, f"{hubs[c]} arrows in", fontsize=6.3, color=MUTED, ha=cha, va="top",
                zorder=7, path_effects=halo)
    # legend in the empty south-west corner
    lx, ly = proj(-9.5, 31.0)
    ax.add_patch(FancyBboxPatch((lx - 0.6, ly - 3.4), 14.2, 4.5, boxstyle="round,pad=0,rounding_size=0.4",
                                fc="white", ec="none", alpha=0.85, zorder=6))
    for k, (lab, kind) in enumerate((("held: strong in both halves", "held"), ("new: strong only in 2021\u20132025", "new"),
                                     ("faded: strong only in 2016\u20132019", "faded"))):
        st = style[kind]
        yy = ly - k * 1.35
        ax.plot([lx, lx + 2.2], [yy, yy], color=st["color"], lw=st["lw"], ls=st["ls"], zorder=7)
        ax.text(lx + 2.6, yy, lab, fontsize=6.5, va="center", zorder=7,
                path_effects=[pe.withStroke(linewidth=2.5, foreground="white")])
    xs, ys = zip(*(proj(*CAPITAL[c]) for c in CAPITAL if c != "IS"))
    ax.set_xlim(min(xs) - 3.2, max(xs) + 2.4)
    ax.set_ylim(ly - 3.6, max(ys) + 1.6)
    ax.set_aspect("equal")
    ax.axis("off")
    fig.subplots_adjust(left=0, right=1, top=1, bottom=0)
    save(fig, "poster_d_change_map")
    print("change map:", strong.kind.value_counts().to_dict(), "hubs:", hubs.head(4).to_dict())


if __name__ == "__main__":
    fig_storyline()
    fig_beyond_chance()
    fig_slope()
    fig_change_map()
    gr, sm = shared_bloc("CY", "GR"), shared_bloc("IT", "SM")
    _, _, lay = storyline_layout()
    print("storyline crossings:", crossings(lay))
    piv = communities.pivot(index="country_code", columns="year", values="community")
    rates = []
    for a, b in combinations(piv.index, 2):
        both = piv.loc[[a, b]].dropna(axis=1)
        if both.shape[1] >= 6:
            rates.append((both.loc[a] == both.loc[b]).mean())
    print(f"GR-CY same bloc {gr}, SM-IT {sm}, median pair rate {np.median(rates):.2f}")
    print("public significant:", public_tests.loc[public_tests.significant_fdr_05, ["from_country", "to_country"]]
          .apply(" → ".join, axis=1).tolist())
    print("saved to", OUT)
