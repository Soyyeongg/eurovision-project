# 12 Points Forever? Revised Project Plan

**Team:** Soyeong, Kelly, Fiona
**Revised:** November 2026
**Repository:** https://github.com/Soyyeongg/eurovision-project

This plan replaces the original implementation plan. Data preparation and network analysis are finished, so Kelly and Fiona can start from the shared notebook.

## 1. What You Need to Know First

- **Roles changed.** Soyeong did data and network analysis. Kelly now does statistics. Fiona does clustering and temporal analysis. We make the poster together.
- **There is one notebook.** All work goes in `notebooks/eurovision_voting_analysis.ipynb`, because the course requires the notebook to run from top to bottom.
- **Graded work must be reproducible.** Every figure on the poster must be created by the notebook.
- **We each answer questions individually.** Everyone should be able to explain the whole analysis, not only their own section.

## 2. Research Question and Story

**Main question:** Do Eurovision jury voting alliances remain stable over time beyond what would be expected by chance?

**Proposed secondary question (to be agreed):** Do public votes show similar patterns?

| Part of the story | Question it answers | Owner |
| --- | --- | --- |
| Network and PageRank | Which countries and relationships stand out? | Soyeong |
| Monte Carlo tests | Which repeated high scores go beyond chance? | Kelly |
| Communities and temporal analysis | Which groups and relationships persist, fade, or emerge? | Fiona |
| Poster | What is the answer, shown clearly? | Whole team |

We should agree on the secondary question before seeing the results. A surprising public result should not change the main question afterwards.

## 3. Grading Requirements

| Requirement | What it means for us |
| --- | --- |
| Presentation of the results | Each person presents and understands the data story |
| Notebook documents data, methods, and findings | Write Markdown explanations in the notebook, not only code |
| Notebook runs top to bottom from the raw data | *Restart Kernel and Run All Cells* must succeed on a fresh clone |
| Notebook produces every poster figure | Figures must come from code. A figure drawn by hand in Figma or Gephi may not meet this requirement |
| Individual questions | Everyone prepares to explain methods and decisions |
| Individual grades and peer feedback | Do your own part, communicate early, and keep your work visible in the repository |

### Required milestones

All milestones are presented to the instructor in person.

| Date | Milestone | Team goal |
| --- | --- | --- |
| November 5 | Plan | Held |
| December 17 | Analysis progress report | Monte Carlo results and community results |
| January 14 | Story draft for peer critique | A poster draft and a clear main message |
| January 28 or February 4 | Final presentation | Final notebook, poster, and individual question preparation |

## 4. What Is Already Done

| Item | Result |
| --- | --- |
| Jury votes extracted | 8,999 |
| Jury votes used for analysis | 8,827 |
| Public votes extracted | 9,076 |
| Public votes used for analysis | 8,770 |
| Networks | 2016-2025, 2016-2019, and 2021-2025 |
| PageRank | Raw and adjusted values for each period |
| Checks | The notebook runs from raw data on a clean clone |

### Notebook map

| Section | Content | Owner | Status |
| --- | --- | --- | --- |
| 0-5 | Setup and jury data preparation | Soyeong | Done |
| 5A | Public data preparation | Soyeong | Done |
| 6-9 | Network, PageRank, robustness checks, period comparison | Soyeong | Done |
| 10 | Findings so far | Soyeong | Done |
| 11 | Statistical analysis | Kelly | Done |
| 12 | Clustering and temporal analysis | Fiona | Done |
| 13 | Poster figures | Whole team | To do |
| 14 (to add) | Conclusions | Whole team | To do |

### Files

| File | Content |
| --- | --- |
| `data/processed/cleaned_votes.csv` | All extracted jury votes |
| `data/processed/voting_opportunities.csv` | Jury votes with scores, period, and `substitute_jury` |
| `data/processed/public_opportunities.csv` | Public votes with scores, period, and `excluded_public_voter` |
| `results/network/network_2016_2025.csv` | Directed country pairs, overall |
| `results/network/network_2016_2019.csv` | Directed country pairs, first period |
| `results/network/network_2021_2025.csv` | Directed country pairs, second period |
| `results/network/pagerank_results.csv` | PageRank scores and ranks |
| `results/network/initial_network.png` | Draft figure, not for the final poster |
| `results/statistics/strong_preference_rates.csv` | Observed 10- and 12-point jury preference rates |
| `results/statistics/simulation_results.csv` | Full 10,000-run Monte Carlo simulation results (jury) |
| `results/statistics/hypothesis_test_results.csv` | Jury hypothesis test results (3+ opportunities, FDR-adjusted) |
| `results/statistics/public_hypothesis_test_results.csv` | Public televote hypothesis test results for comparison |
| `results/statistics/period_hypothesis_test_results.csv` | Period-by-period jury test results (2016-2019 vs. 2021-2025) |
| `results/statistics/statistical_summary.png` | 3-panel statistical summary chart (jury, public, comparison) |
| `results/clustering/community_results.csv` | Louvain community of each country, per period |
| `results/clustering/community_by_year.csv` | Louvain community of each country, per contest year |
| `results/clustering/community_stability.csv` | Adjusted Rand Index between the communities of each pair of years |
| `results/clustering/temporal_changes.csv` | Persistent, fading, and emerging relationships between periods |
| `results/clustering/*.png` | Community matrices, yearly stability, persistent pairs, and temporal change figures |

### Variables ready to use in the notebook

| Variable | Content |
| --- | --- |
| `analysis_opportunities` | 8,827 jury votes for analysis |
| `analysis_public_opportunities` | 8,770 public votes for analysis |
| `network_tables` | Network table for each period |
| `graphs` | NetworkX graph for each period |
| `pagerank_results` | PageRank table |
| `connection_changes` | Relationship changes between periods |
| `select_period()` | Selects rows for a period |

## 5. Decisions and Why We Made Them

| Decision | Reason |
| --- | --- |
| Use Grand Finals from 2016-2025, excluding 2020 | Jury and public votes are available separately, and the 2020 contest was cancelled |
| Count only years when a vote was possible | A country outside the final could not receive points, so that year is not a zero |
| Keep zero-point votes when the country was a finalist | About 60% of jury votes are zero. Removing them would inflate averages |
| Exclude 172 substitute jury votes | They were calculated by the EBU and are not real jury decisions: Belarus (2019), and Azerbaijan, Georgia, Montenegro, Poland, Romania, and San Marino (2022) |
| Add `adjusted_weight` | Raw averages ranked North Macedonia first overall after one final. Adjusted values pull low-opportunity pairs toward the overall mean |
| Use `pagerank_adjusted` as the main value | It reduces that problem without strongly favouring frequent finalists. `pagerank_raw` is kept for comparison |
| Use `PRIOR_STRENGTH = 3` | The leading countries stay nearly the same for values from 2 to 10 (Section 8) |
| Split the periods at 2020 | The cancellation is a natural gap. We can show differences, but we cannot claim that COVID caused them |
| Exclude Rest of the World from public analysis | It is an aggregate of non-participating countries, not one country |
| Exclude San Marino from public analysis | It has no telephone network independent of Italy's, so its public points may not be a real televote |

### Limitations to keep in mind

1. **Receiving country effect.** A high score can reflect a strong entry that year, not an alliance.
2. **Few opportunities.** A pair has at most 9 opportunities, so weak relationships are hard to detect.
3. **Public data quality.** We did not find a complete list of substitute public results, so some may remain. Treat public results as a secondary comparison.
4. **Causes.** We cannot tell whether a pattern comes from politics, culture, language, or music taste. "Alliance" should not be presented as proof of collusion.

## 6. Kelly: Statistical Analysis (Section 11)

**Goal:** Test whether repeated 10- and 12-point votes occur more often than expected by chance.

**Step by step**

1. Run the notebook from the top and read Sections 3-5 and 8.
2. **Before looking at results,** write down and share:
   - the null model
   - the minimum number of opportunities for testing a pair
   - the significance threshold
   - the multiple-testing correction
3. Count `strong_preference` events and opportunities for each directed pair, using `analysis_opportunities`.
4. Build the Monte Carlo simulation. It must follow each year's real rules: eligible finalists only, no self-votes, and one 10 and one 12 per jury.
5. Account for each country's strength that year. Equal probabilities would treat popular entries as alliances. A rank-based model such as Plackett-Luce is one option.
6. Check the model by comparing simulated and observed totals for each receiving country.
7. Calculate one-sided Monte Carlo p-values and apply the correction, such as Benjamini-Hochberg.
8. Test each period as well, to show whether a relationship stays unusual over time.
9. Write the test as a function, and run it on `analysis_public_opportunities` for the comparison.
10. Fix the random seed, explain the method in Markdown, and interpret the results.

**How to interpret the results**

- A significant result means the pattern is unusual under our model. It does not explain why.
- A non-significant result does not prove that no alliance exists, because each pair has few opportunities.
- Do not change the model or threshold to obtain a preferred result.

**Save to `results/statistics/`**

- `strong_preference_rates.csv`
- `simulation_results.csv`
- `hypothesis_test_results.csv`
- Statistical figures created in the notebook

**Tools:** NumPy, Pandas, SciPy

**Hand off to Fiona and the team:** the list of statistically unusual pairs, with their evidence.

## 7. Fiona: Clustering and Temporal Analysis (Section 12)

**Goal:** Show whether communities and relationships remain stable.

### Community and temporal analysis

1. Run the notebook from the top and read Sections 6-9.
2. Apply community detection to `graphs` for each period. Use `adjusted_weight`.
3. Compare communities between periods, accounting for countries that appear in only one period.
4. Define the persistent, fading, and emerging rules before looking at the final lists.
5. Combine those rules with Kelly's results. A "loyal ally" should be strong in both periods and statistically unusual.
6. Report pairs without enough opportunities as "not comparable", not as fading.
7. Save the results and explain them in Markdown.

**Draft classification rule to review**

| Category | 2016-2019 | 2021-2025 | Change in `adjusted_weight` |
| --- | --- | --- | --- |
| Persistent | Top 50 | Top 50 | No rule |
| Fading | Top 50 | Outside top 50 | Falls by at least 0.1 |
| Emerging | Outside top 50 | Top 50 | Rises by at least 0.1 |

The draft requires at least 2 opportunities in both periods. These thresholds are judgement calls, so please test how much the lists change. Also check whether one receiving country dominates a category, because that may reflect its overall performance.

**K-means is the first thing to reduce if time runs short.** It overlaps with community detection. If used, explain how missing participation is handled and how the number of clusters was chosen.

**Save to `results/clustering/`**

- `community_results.csv`
- `kmeans_clusters.csv`, if K-means is used
- `temporal_changes.csv`

**Tools:** NetworkX, scikit-learn, Pandas, Matplotlib

## 8. Poster and Remaining Work

### Poster (whole team)

We make one poster together. Once Fiona's analysis is done, and by the end of December at the latest, we will meet to decide who does what. The story draft is due on January 14, so we should not start later than that.

Requirements for the poster:

1. Agree on a one-sentence main message as a team.
2. Create every figure in Section 13 of the notebook and save it to `visualization/poster/`.
3. Reuse the same country order and positions across periods.
4. Follow the format of a Graph Drawing Contest poster: the research question and the short answer go in the title area, the method goes in one short strip, and the figures carry the findings. There is no separate box for the question, the answer or the limitations. The limitations stay in the notebook, on the explainer site, and in the presentation.

**Current layout (A0, draft)**

| Part | Content | Why |
| --- | --- | --- |
| Title area | Question, short answer ("Rarely, and not for long"), authors, and a 1–12 points motif with 10 and 12 marked | The reader sees the question and the answer first |
| Main | Storyline of yearly jury blocs, 2016–2025, with each year's winner and the share of 100 Louvain runs in which a pair shares a bloc | It shows every country and how blocs change over time |
| Supporting | Jury points of five pairs against what popularity predicts | It shows which pairs are beyond chance |
| Supporting | Map of strong jury pairs: held, new and faded between 2016–2019 and 2021–2025 | It shows that alliances fade and new ones follow the winners |
| Stories | Four short cards (Greece ↔ Cyprus, San Marino → Italy, Germany & Belgium, Sweden) | They make the findings memorable |
| Method | One strip: the popularity null model and the over-time analysis | Readers can check how we got the answer |

### Soyeong

1. Support questions about the data and network sections.
2. Check that each merge still runs from top to bottom.
3. Add Section 14 with the team, answering the main and secondary questions.
4. Prepare the data and network part of the presentation.

## 9. How We Work in the Notebook

The notebook is one shared file, and notebook merge conflicts are hard to fix. Please follow these rules.

**Setup**

```bash
git clone https://github.com/Soyyeongg/eurovision-project.git
cd eurovision-project
python3 -m pip install -r requirements.txt
python3 -m jupyter lab
```

**For each task**

```bash
git switch main
git pull
git switch -c your-branch-name
```

1. Test ideas in a separate draft notebook, such as `notebooks/drafts/statistics_draft.ipynb`.
2. Tell the team before you edit the main notebook. Only one person should edit it at a time.
3. Move finished work to your section.
4. Select *Restart Kernel and Run All Cells* and confirm that there are no errors.
5. Commit and push your branch, then open a Pull Request.
6. Merge it into `main` and tell the team.

**Writing rules**

- Write all code and explanations in English.
- Explain each step in Markdown: what you do, why, and what the result means.
- Use only relative paths and data created earlier in the notebook.
- Use clear variable names, and do not overwrite shared variables such as `network_tables`.
- Use `assert` to check important results.
- Fix random seeds so that results can be reproduced.
- Add any new library to `requirements.txt`.
- Do not edit `data/raw`.

## 10. Timeline

| Target | Kelly | Fiona | Soyeong |
| --- | --- | --- | --- |
| Now | Choose the null model and test rules | Choose the community method and classification rules | Hand over the code |
| By December 17 | Complete jury tests | Complete community detection | Check that merges run |
| By the end of December | Run the public comparison | Complete classification | Help write conclusions |
| Before January 14 | Check the statistical text | Check the temporal text | Test the notebook on a fresh clone |
| Before the final presentation | Finalize results | Finalize results | Run the final full check |

**Whole team:** Meet about the poster once Fiona's analysis is done, and by the end of December at the latest. Prepare a poster draft for January 14, then finalize the poster and presentation.

## 11. Open Questions

**For the team**

1. Do we add the secondary public question?
2. Do we use the matrix as the main figure, and who does which poster task? We will decide after Fiona's analysis, and by the end of December at the latest.
3. What are the final test and classification rules?
4. Who presents each part?

**For the instructor**

1. If every figure comes from the notebook, can we arrange the final layout in a design tool?
2. Is a matrix as the main figure with a supporting network acceptable?
3. Is it acceptable to keep a documented subset of the raw data in the repository?
4. What are the rules on using AI tools?

The repository is private for now, because we did not find a license for the dataset. We should check the terms before making it public.

## 12. Data Source and Contest Theme

The data comes from the [Graph Drawing Contest Eurovision dataset](https://github.com/Graph-Drawing-Contest/eurovision-dataset), at commit `1f39f6b`. The 2026 contest deadline has passed, so the course requirements in Section 3 come first. Its advice is still useful for our poster: state the question on the poster, show most of the relationships, and aim for readability and interesting findings. We follow the format of a contest poster (see Section 8).

## 13. Definition of Done

**Notebook**

- [ ] Runs from raw data on a fresh clone with no errors
- [ ] Creates every poster figure
- [ ] Documents data, methods, and findings in English
- [ ] Includes Sections 11, 12, 13, and 14

**Analysis**

- [ ] Test rules were written down before the results were reviewed
- [x] Monte Carlo tests and multiple-testing correction are complete
- [x] Communities and temporal changes are analyzed
- [ ] Limitations are stated with the findings

**Poster and presentation**

- [ ] The poster states the research question and answers it
- [ ] Every figure can be traced to a notebook cell
- [ ] Each person can explain the whole analysis and answer individual questions
- [ ] All milestones are presented to the instructor in person
- [ ] The presentation is rehearsed
