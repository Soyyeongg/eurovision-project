"""Builds visualization/v2.3/audit.html: the Version 2.2 scientific audit, the measured design decisions,
the colour-vision check, the changelog from Version 2.1 and a heuristic (not user-tested) evaluation.

Version 2.3 = Version 2.2 + vote matrix + story markers + direct headline; the Version 2.2 audit still applies.
Run from the repository root after notebooks/v2_2/audit_v22.py, notebooks/v2_3/build_data_v23.py and notebooks/v2_3/cvd_check.py:
    python notebooks/v2_3/build_audit_page.py
"""
import json
from html import escape as e

A = json.load(open("results/v2_2/audit.json"))
Y = json.load(open("results/v2_2/year_label_options.json"))
C = json.load(open("results/v2_3/cvd_check.json"))
MX = json.load(open("results/v2_3/matrix_check.json"))
mx_rows = "".join(
    f"<tr><td>{e(r['pair'].replace('>', ' → '))}</td><td class='m'>{' '.join(f'{y}:{v}' for y, v in r['points'].items())}</td>"
    f"<td class='m'>{r['O']} of {r['n']}</td><td class='m'>{r['O_test']} of {r['n_test']}</td><td class='{'ok' if r['matches_test'] and r['matches_data_json'] else 'bad'}'>{'✓' if r['matches_test'] and r['matches_data_json'] else '✗'}</td></tr>" for r in MX["rows"])

audit_rows = "".join(
    f"<tr><td>{e(r['item'])}</td><td>{e(str(r['shown']))}</td><td class='m'>{e(str(r['recomputed']))}</td>"
    f"<td class='{'ok' if r['ok'] else 'bad'}'>{'✓' if r['ok'] else '✗'}</td><td class='h'>{e(r['how'])}</td></tr>" for r in A["rows"])
year_rows = "".join(
    f"<tr{' class=best' if k == 'ring, smoothness 10' else ''}><td>{e(k)}{' (used)' if k == 'ring, smoothness 10' else ''}</td><td class='m'>{v.get('all')}</td><td class='m'>{v.get('focus')}</td>"
    f"<td class='m'>{v.get('spread_deg', '–')}</td><td class='h'>{e(v.get('note', ''))}</td></tr>" for k, v in Y.items())
cvd_rows = "".join(
    f"<tr><td>{k}</td><td class='m'>{v['focus_pair_distance']}</td><td class='h'>{'; '.join(f'{e(a)}: {b}' for a, b in v['closest'][:3])}</td></tr>" for k, v in C.items())

html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>12 Points Forever? · Version 2.3 audit, changes and evaluation</title>
<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&family=Inter:wght@400;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
body{{margin:0;background:#FBF9F4;color:#14202F;font:15px/1.55 Inter,Arial,sans-serif}}
main{{max-width:1080px;margin:0 auto;padding:32px 20px 60px}}
h1,h2{{font-family:"Source Serif 4",Georgia,serif;line-height:1.1}}h1{{font-size:36px;margin:0 0 6px}}h2{{font-size:25px;margin:38px 0 8px;border-top:1px solid #D5DBE3;padding-top:22px}}
p,li{{color:#3A4757;max-width:80ch}}b{{color:#14202F}}
table{{border-collapse:collapse;width:100%;font-size:13.5px;margin:8px 0}}th,td{{text-align:left;padding:6px 8px;border-bottom:1px solid #E3E0D8;vertical-align:top}}th{{font-size:12px;color:#5A6676;text-transform:uppercase;letter-spacing:.5px}}
.m{{font-family:"IBM Plex Mono",monospace;font-size:12.5px}}.h{{color:#5A6676;font-size:12.5px}}.ok{{color:#0B7E8E;font-weight:700}}.bad{{color:#A8245E;font-weight:700}}
tr.best td{{color:#8F600B;font-weight:600}}.scroll{{overflow-x:auto}}img{{max-width:100%;border:1px solid #D5DBE3;border-radius:6px}}
.note{{background:#F1EEE6;border-radius:8px;padding:10px 14px;color:#3A4757}}
</style></head><body><main>
<h1>Version 2.3: audit, changes and evaluation</h1>
<p>12 Points Forever? · The Gravity of Votes · Soyeong Jeong · Fiona Aurelia Tunggalmuljo · Mingwai Kelly Bin.
<a href="index.html">Interactive page</a> · <a href="poster_v23.pdf">Poster PDF (A0)</a> · <a href="comparison_v1_v22_v23.png">Versions 1, 2.2 and 2.3 side by side</a></p>

<h2>0. What Version 2.3 adds to Version 2.2</h2>
<p>Version 2.2 was compared with Version 1. Version 1 was easier to read at first sight, for two reasons: its straight storyline and its vote-by-vote rows of real points. Version 2.3 keeps all of Version 2.2 and takes those two strengths back:</p>
<ul>
<li><b>A direct answer in the headline:</b> “Rarely, and not for long.”, then the 3 of 1,453 sentence.</li>
<li><b>The exceptions, vote by vote.</b> For the three significant directions and one popular non-significant contrast (Finland → Sweden), the matrix shows the points given in every final:
  <ul>
  <li>filled circle = 10 or 12;</li>
  <li>ring = 1–8 points;</li>
  <li>dot = 0;</li>
  <li>– = not both in the final.</li>
  </ul>
  Beside each row, the count of top votes is drawn against the popularity-only expectation. It replaces the schematic. The test result can now be checked by eye: Greece gave Cyprus a 10 or 12 in 5 of 7 shared finals, when about 0.4 were expected.</li>
<li><b>Story markers.</b> ① (Greece leaves Cyprus’ community in 2022) and ② (San Marino joins Italy in 2024) sit on the real dots in the orbit and on the same cells of the persistence strip. They link the two views without repeating text.</li>
</ul>
<p>Each matrix row was rebuilt from <code>voting_opportunities.csv</code>. Its count of 10s and 12s and its number of shared finals equal O and n of the Monte Carlo test:</p>
<table><thead><tr><th>Pair</th><th>Points per final</th><th>Matrix O of n</th><th>Test O of n</th><th></th></tr></thead><tbody>{mx_rows}</tbody></table>
<p><b>Heuristic comparison of Version 1, Version 2.2 and Version 2.3</b> (our own reading, not a user study):</p>
<ul>
<li><b>Version 1</b> is the quickest to read.</li>
<li><b>Version 2.2</b> has the strongest evidence: all 1,453 pairs, the FDR threshold, null distributions, uncertainty and the measured layout benefit.</li>
<li><b>Version 2.3</b> keeps the Version 2.2 evidence. It brings back the concrete votes and the direct answer, so a reader who skips the statistics still sees why Greece ↔ Cyprus and San Marino → Italy stand out and why Sweden does not.</li>
</ul>
<img src="comparison_v1_v22_v23.png" alt="Versions 1, 2.2 and 2.3 of the poster side by side">

<h2>1. Scientific audit</h2>
<p>Every number printed on the poster was recomputed from <code>data/processed/voting_opportunities.csv</code>, the stored partitions and the stored
simulation histograms by <code>notebooks/v2_2/audit_v22.py</code>, without the drawing code. Result: <b>{sum(r['ok'] for r in A['rows'])} of {len(A['rows'])} checks agree</b>; no number had to change.</p>
<div class="scroll"><table><thead><tr><th>Item</th><th>On the poster</th><th>Recomputed</th><th></th><th>How</th></tr></thead><tbody>{audit_rows}</tbody></table></div>
<p><b>Statistical points checked.</b></p>
<ul>
<li>The Monte Carlo p-value is one-sided, p = (#replays with at least O top votes + 1) / (10,000 + 1). It can never be 0. Its floor is 1/10,001 ≈ 1.0 × 10⁻⁴, and the poster never prints p = 0.</li>
<li>Benjamini–Hochberg over all 1,453 tested pairs rejects k = 3 hypotheses, so the threshold is p ≤ 3 × 0.05 / 1,453 = 1.03 × 10⁻⁴.
  <ul>
  <li>The three significant pairs are tied at the floor.</li>
  <li>The next p-value is 8.0 × 10⁻⁴ (Finland → Sweden). It would need to be ≤ 1.38 × 10⁻⁴ to be rejected.</li>
  <li>Tied p-values share q = 0.048.</li>
  </ul></li>
<li><b>Monte Carlo resolution.</b> With 10,000 replays the three pairs reach the smallest p that can be shown. A re-run with 100,000 replays keeps the same three pairs (q = 0.019).</li>
<li><b>Crossings.</b> The 732 crossings were counted two ways, by the exact formula and by intersecting the sampled drawn curves, and both give 732. Every baseline uses the same definition: two country lines intersect between consecutive contests. For the Version 1 straight storyline this is the number of order inversions, because straight segments cross at most once.</li>
</ul>

<h2>2. Wording corrected</h2>
<ul>
<li>“expected without any loyalty” → <b>“expected under the popularity-only null model”</b>.</li>
<li>“ARI −0.04, no more alike than chance” is removed. The poster defines ARI (1 = same partition, 0 = chance-level agreement) and says that no test was made on it. The 0.05 between contests is compared with the 0.51 between two runs of the algorithm on the same contest. This is a comparison, not a significance test.</li>
<li>“Voting blocs rarely persist” is supported by the low mean consecutive ARI and the strip. Greece–Cyprus is the exception, together in 7 of 9 contests.</li>
<li>“Only 3 of 1,453 directed voting relationships significantly exceed popularity-based expectations” means: tested jury → finalist pairs with at least 3 shared finals, one-sided, BH FDR 5%.</li>
<li><b>Limitation added.</b> Popularity is estimated from the same juries’ points, including the tested votes, which makes the test conservative. Songs and diaspora are not modelled.</li>
<li>The persistence strip separates two quantities:
  <ul>
  <li>the share of 100 Louvain runs with the pair together (the cell value);</li>
  <li>membership in the reported partition (the outline).</li>
  </ul>
  They can disagree. San Marino and Italy share an arc in 2016 although only 18% of runs agree. A dash marks San Marino 2022, whose jury result was replaced by a substitute and removed.</li>
</ul>

<h2>3. Design decisions, measured</h2>
<p><b>Year labels.</b> Each option was scored by the trajectory sample points (every 4 px) covered by the year labels, both for all lines and for the Greece, Cyprus, San Marino and Italy lines alone. All options use the poster geometry.</p>
<p>In the ring option a dynamic programme picks one angle per ring. It minimises covered points, weighting the four focus lines 25×, and keeps the angle change between consecutive years small. Labels may not overlap each other or the centre text.</p>
<p>With smoothness 10, all ten labels fall within 21° and read as one spoke from 2016 inward to 2025 outward. They cover none of the focus lines and fewer background points than the corridor used in Version 2. The ruler beside the graph (Version 2.1) covers nothing but separates the years from the rings.</p>
<table><thead><tr><th>Option</th><th>Covered points, all lines</th><th>Focus lines</th><th>Angular spread (°)</th><th></th></tr></thead><tbody>{year_rows}</tbody></table>
<p><b>Community separation.</b> Four variants were rendered with the same data and layout (image below):</p>
<ul>
<li><b>A (Version 2.1).</b> Adjacent arcs merge into grey bands.</li>
<li><b>C.</b> End gaps shorten each arc, which weakens “arc length = number of countries”.</li>
<li><b>D.</b> Heavy outlines compete with the trajectories.</li>
<li><b>B (used).</b> Fill × 0.6, still encoding certainty; a 0.8 px outline on every multi-country arc; dashed outline and hatching under 50%; background lines at opacity 0.32.</li>
</ul>
<p>Uncertainty is shown by opacity, dashes and hatching, never by size.</p>
<img src="alternatives_separation.png" alt="Four renderings of Alliance Orbits with different community separation styles">
<p><b>Trajectories.</b> The focus lines are traceable through several cues:</p>
<ul>
<li>a background-coloured casing;</li>
<li>yearly dots of 3.6 px with a 1.2 px halo;</li>
<li>solid versus dashed strokes within each pair;</li>
<li>one label per pair at its 2025 end.</li>
</ul>
<p>No line was offset, so every dot sits at its true slot.</p>
<p><b>Statistical Escape.</b> The changes are:</p>
<ul>
<li>axis titles in plain language (“How much more than expected?”, “How statistically unusual?”), with the formula as a subtitle;</li>
<li>the null-distribution inset moved out of the data region into a row of four histograms below the plot;</li>
<li>positive points at opacity 0.62 instead of 0.42;</li>
<li>Greece → Cyprus and Cyprus → Greece labelled separately, above and below.</li>
</ul>
<p>The two significant points stay at their true positions: z = 7.36 and 7.14, both at the p floor.</p>

<h2>4. Colour vision and contrast</h2>
<p>The light poster was simulated with the Machado, Oliveira &amp; Fernandes (2009) matrices at full severity (image below). Distances between key hues are CIE ΔE₇₆; above about 20 is clearly distinguishable.</p>
<p>The first V2.2 palette gave Greece/Cyprus against San Marino/Italy only ΔE 10 under protanopia. The colours were changed as follows:</p>
<ul>
<li>magenta #C72F6B → <b>#A8245E</b> (darker);</li>
<li>teal #0B767B → <b>#0B7E8E</b>;</li>
<li>Cyprus line → <b>#E58AB0</b>.</li>
</ul>
<p>The protanopia distance rose to 19.1. The remaining close pairs either never share a chart (Germany/Belgium and “fewer than expected”) or are separated by line width, dash and halo (San Marino against the thin background lines).</p>
<table><thead><tr><th>Simulation</th><th>Greece/Cyprus vs San Marino/Italy</th><th>Closest pairs</th></tr></thead><tbody>{cvd_rows}</tbody></table>
<img src="cvd_check.png" alt="The light poster simulated for normal vision, protanopia, deuteranopia and tritanopia">
<p>WCAG contrast of text on the ivory background (#FBF9F4):</p>
<ul>
<li>ink 15.6; secondary 9.0; tertiary 5.5;</li>
<li>magenta 6.5; teal 4.5; gold 5.2; purple 5.6.</li>
</ul>
<p>The light tints for Cyprus and Italy are used only for lines; their labels use the base hue.</p>

<h2>5. Print size</h2>
<p>The poster is designed for <b>A0 portrait, 841 × 1189 mm</b>, and the PDF is one vector page of that size. One layout pixel prints as 0.749 mm.</p>
<ul>
<li>The smallest text, histogram tick numbers at 8.1 px, prints at about 6 mm (about 17 pt).</li>
<li>Body and methods text, 10.5–11 px, prints at about 8 mm (about 22–23 pt).</li>
<li>The title prints at about 45 mm.</li>
</ul>
<p>The high-resolution PNG is 4492 × 6348 px; the web PNG is 1061 × 1500 px. The QR code decodes from the PNG.</p>

<h2>6. Changes from Version 2.1 (light)</h2>
<ul>
<li><b>Base.</b> The light edition is now the default; dark is an alternative with the same layout.</li>
<li><b>Header.</b> The conclusion “Voting blocs rarely persist.” is set large, followed by one sentence with 3 of 1,453 in the accent colour, not as a separate KPI tile.</li>
<li><b>Graph 01, layout:</b>
  <ul>
  <li>The orbit sits on the left, with “Layout optimization · 60% fewer crossings vs. random ordering” and the five real baselines on the right (Random 1,819; Alphabetical 1,662; V1 straight 1,405; V1 circular 1,319; Optimized 732), plus the crossing definition and “An algorithmic score, not a reading test.”</li>
  <li>The centre reads 0.05 · Between-contest ARI, with the same-contest value of 0.51.</li>
  </ul></li>
<li><b>Graph 01, drawing:</b>
  <ul>
  <li>Years are written on their rings; 2020 is labelled “no contest”.</li>
  <li>Community outlines are added.</li>
  <li>There are pair labels (Greece / Cyprus, San Marino / Italy, Germany / Belgium) and larger yearly markers.</li>
  <li>The four long annotations are removed, because the strip now carries their content.</li>
  </ul></li>
<li><b>New: Community Persistence Strip.</b> “How often do they stay together?” shows real run shares for Greece–Cyprus and San Marino–Italy, 2016–2025. 2020 is marked “no contest”; a dash means not in the contest; outlines mark the reported partition; a 7 of 9 / 3 of 8 summary ends each row.</li>
<li><b>Graph 02:</b>
  <ul>
  <li>plain-language axis titles;</li>
  <li>the histograms moved out of the plot, with O, E, n, p and q for Greece → Cyprus, Cyprus → Greece, San Marino → Italy and Montenegro → Serbia;</li>
  <li>separate labels for the two Greece–Cyprus directions;</li>
  <li>Montenegro → Serbia now carries the message “Large deviation does not necessarily mean strong statistical evidence.”;</li>
  <li>the BH line is labelled “FDR 5% threshold”.</li>
  </ul></li>
<li><b>Graph 03:</b>
  <ul>
  <li>two numbered steps (① account for popularity, R = O − E; ② test significance, Monte Carlo + FDR);</li>
  <li>Sweden is outlined in the significant state, and its note says the node keeps its size while its edges vanish;</li>
  <li>larger arrowheads;</li>
  <li>a “Significant relationships — magnified detail” schematic, marked as not the layout, replaces the ×3 zoom circles.</li>
  </ul></li>
<li><b>Footer.</b> Three findings: Time 0.05, Chance 3 / 1,453, Graph drawing 60%. The methods are shorter and the text is larger, and the limitations are stated.</li>
<li><b>Interactive:</b>
  <ul>
  <li>light theme by default with a dark toggle;</li>
  <li>hovering or clicking a year highlights its ring and communities and lists that contest’s memberships with certainty and ARI;</li>
  <li>selecting one country shows its yearly membership and certainty;</li>
  <li>selecting two countries adds their row to the persistence strip;</li>
  <li>each pair shows O, E, n, z, raw p, q, the null distribution and a classification;</li>
  <li>the four gravity states and the λ slider are kept, with their explanation, in the advanced panel.</li>
  </ul>
  Automated checks: 53 of 53 pass.</li>
</ul>

<h2>7. Heuristic evaluation, Version 2.1 light vs Version 2.2</h2>
<p class="note">This is the authors’ own walkthrough against the brief, not a user study; nobody outside the team was tested.</p>
<table><thead><tr><th>Test</th><th>Version 2.1 light</th><th>Version 2.2</th></tr></thead><tbody>
<tr><td>3 seconds: Eurovision, changing communities, few significant relationships</td><td>Title and orbit visible. The answer sentence is long, and “3 of 1,453” is inside it at body weight.</td><td>“Voting blocs rarely persist.” is the largest text after the title. The “3 of 1,453” in magenta and the strip are visible before any graph is read.</td></tr>
<tr><td>10 seconds: what each graph shows</td><td>Four annotations and a year ruler beside the orbit compete for attention.</td><td>One orbit, a crossing chart next to it and a two-row strip below. Every graph has a kicker and a one-line lede.</td></tr>
<tr><td>30 seconds: the evidence chain</td><td>The Monte Carlo inset covers part of the scatter, and the ×3 zooms are hard to read.</td><td>The steps read in order: scatter, then histograms below it, then the two numbered steps, then the schematic with counts and expectations.</td></tr>
<tr><td>Tracing Greece, Cyprus, San Marino and Italy</td><td>Years are on a separate ruler, and labels name single countries.</td><td>Years sit on the rings, off the focus lines, and labels name pairs. The strip gives the yearly answer directly.</td></tr>
<tr><td>Statistics</td><td>The BH line was labelled; p was never 0 in the data, but the floor was not explained.</td><td>The threshold, the p floor and q are printed; the limitation of popularity estimated from the same votes is added; no significance is claimed for ARI.</td></tr>
<tr><td>Print (A0)</td><td>Smallest text 9.5 px</td><td>Smallest text 8.1 px, only for histogram ticks; body text is larger (10.5–13 px); CVD-checked palette.</td></tr>
</tbody></table>
<p>Open issues we are aware of:</p>
<ul>
<li>The four focus lines still cross other lines (the layout minimises all crossings, not theirs alone).</li>
<li>In the observed network the Greece–Cyprus edges are short because the nodes are close.</li>
<li>Below about 900 px the interactive page stacks its panels.</li>
</ul>

<h2>8. Reproduce</h2>
<p>From the repository root, run:</p>
<ol>
<li><code>python notebooks/v2_2/audit_v22.py</code> — the audit, and <code>visualization/v2.2/data.json</code>;</li>
<li>serve <code>visualization/</code> on port 8792;</li>
<li><code>bash notebooks/v2_3/export_poster.sh</code> — PDF, PNG, SVG, per-graph SVG and the CVD check;</li>
<li><code>python notebooks/v2_3/build_data_v23.py</code>, then <code>python notebooks/v2_3/build_audit_page.py</code> — this page.</li>
</ol>
<p>The drawing code is <code>visualization/v2.3/orbits23.js</code>. Versions 1, 2, 2.1 and 2.2 are unchanged in their own folders.</p>
</main></body></html>
"""
open("visualization/v2.3/audit.html", "w").write(html)
print("audit.html written")
