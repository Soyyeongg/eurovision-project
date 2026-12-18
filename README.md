# 12 Points Forever?

A statistical and network analysis of Eurovision jury voting alliances.

**Research question:** Do Eurovision jury voting alliances remain stable over time beyond what would be expected by chance?

## Scope

- Grand Final jury votes, 2016-2025, excluding 2020 (contest cancelled)
- Grand Final public votes for the same years, prepared for comparison
- Periods: 2016-2025 (overall), 2016-2019 and 2021-2025 (comparison)
- Strong preference: 10 or 12 points
- Normalized score: awarded points / 12

## Project structure

```text
data/raw/              Source data used by the analysis (do not edit)
data/processed/        cleaned_votes.csv, voting_opportunities.csv, public_opportunities.csv
notebooks/             eurovision_voting_analysis.ipynb, the full analysis
results/network/       Network files, PageRank results, draft network figure
results/statistics/    Strong preference rates, Monte Carlo test results, summary chart
results/clustering/    Clustering and temporal results
visualization/poster/  A0 poster files
```

## Poster versions

| Version | Poster and interactive page | Files to edit |
| --- | --- | --- |
| Version 1 (storyline) | [soyyeongg.github.io/eurovision-project](https://soyyeongg.github.io/eurovision-project/) | Poster: `visualization/poster/v1/`. Interactive page: `index.html` on the `gh-pages` branch |
| Version 2 (Alliance Orbits) | [soyyeongg.github.io/eurovision-project/v2](https://soyyeongg.github.io/eurovision-project/v2/) | `visualization/v2/` (the live site is a copy on the `gh-pages` branch, folder `v2/`) |

Version 2 at a glance:

- `poster.html`: the A0 poster. `index.html` and `app.js`: the interactive page. `orbits23.js`: draws every graph for both.
- `data.json`: all numbers, built by `notebooks/v2_3/build_data_v23.py`. Do not edit it by hand.
- To export the poster again (PDF, PNG, SVG), run from the repository root: `python3 -m http.server 8792 --directory visualization &`, then `bash notebooks/v2_3/export_poster.sh`.
- Earlier drafts are kept unchanged in `visualization/v2.0/`, `v2.1/` and `v2.2/`.

## Setup

```bash
python3 -m pip install -r requirements.txt
python3 -m jupyter lab
```

Open `notebooks/eurovision_voting_analysis.ipynb` and select *Restart Kernel and Run All Cells*. It runs from the raw data and creates every processed file and figure. Its file paths are relative to the `notebooks` folder.

## Using the data

- `voting_opportunities.csv` keeps all 8,999 eligible votes. Filter to `substitute_jury == False` for analysis, which leaves 8,827.
- 172 votes are excluded because they are substitute results calculated by the EBU, not real jury votes: Belarus (2019), and Azerbaijan, Georgia, Montenegro, Poland, Romania, and San Marino (2022).
- Network and PageRank files already exclude them.
- `weight` is the raw average normalized score per eligible opportunity.
- `adjusted_weight` pulls low-opportunity pairs toward the overall mean, using `PRIOR_STRENGTH = 3`.
- `pagerank_adjusted` is the main PageRank value. `pagerank_raw` is kept for comparison.
- `public_opportunities.csv` keeps all 9,076 public votes. Filter to `excluded_public_voter == False` for analysis, which leaves 8,770. Rest of the World and San Marino are excluded, and other substitute public results may remain (see Section 5A of the notebook).
- `results/statistics/` contains the 10,000-run popularity-weighted Monte Carlo hypothesis tests (`RANDOM_SEED = 42`, `MIN_OPPORTUNITIES = 3`, Benjamini-Hochberg `FDR < 0.05`).
- `hypothesis_test_results.csv` (jury) and `public_hypothesis_test_results.csv` (public) contain the filtered pair-level p-values and FDR-adjusted significance flags (`significant_fdr_05`).
- `period_hypothesis_test_results.csv` contains separate jury tests for `2016-2019` and `2021-2025`, and `statistical_summary.png` summarizes the main jury vs. public findings.

## Data source

`data/raw` is a subset of the [Graph Drawing Contest Eurovision dataset](https://github.com/Graph-Drawing-Contest/eurovision-dataset) at commit `1f39f6b`: the Grand Final results, contestant files, and country names for the years above. Lyrics and other rounds are not included. See that repository for its original sources.

## Team

Everyone works in the same notebook, in their own section. To avoid merge conflicts, only one person should change it at a time, and everyone should run `git pull` first.

- Soyeong: data preprocessing and network analysis
- Kelly: statistical analysis
- Fiona: clustering and temporal analysis
