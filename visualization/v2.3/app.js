{
const $ = id => document.getElementById(id);
const { esc, f } = V23;
let theme = new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
let T = V23.THEMES[theme];
const tip = $('tip');
let D, F;
const S = {
  sel: [], pair: null, hover: null, range: [2016, 2025], year: null, yearHover: null,
  o: { bg: true, ari: false, unc: 'v22', lay: 'opt' },
  view: 'escape',
  a: { sig: 'all', sign: 'all', nmin: 3, src: '', dst: '', cmp: [] },
  g: { mode: 'observed', lam: 0, dir: 'both', pos: true, neg: true, wmin: 0.05, size: 'pop' },
};
const name = c => D.countries[c]?.name || c;
const pct = v => v === null || v === undefined ? '–' : Math.round(v * 100) + '%';
const fmtP = p => p < 0.001 ? p.toExponential(1) : p.toFixed(3);
const BASE = 'https://soyyeongg.github.io/eurovision-project/v2.3/';

async function load() {
  const r = await fetch('data.json');
  const reader = r.body.getReader();
  const parts = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    $('loading').textContent = `Loading data… ${Math.round(got / 1024)} KB`;
  }
  const buf = new Uint8Array(got); let o = 0;
  for (const p of parts) { buf.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}

function showTip(html, ev) {
  tip.innerHTML = html; tip.style.display = 'block';
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = ev.clientX + 14, y = ev.clientY + 14;
  if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
  if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
const hideTip = () => { tip.style.display = 'none'; };

const zooms = {};
function zoomable(box, key) {
  const svg = d3.select(box).select('svg');
  const g = svg.select('g.zoomable');
  svg.selectAll('text').each(function () { this.dataset.fs = this.getAttribute('font-size'); });
  const z = d3.zoom().scaleExtent([1, 8]).filter(e => e.type === 'wheel' ? (e.ctrlKey || e.metaKey) : !e.button).on('zoom', e => {
    g.attr('transform', e.transform);
    const k = e.transform.k;
    svg.selectAll('text').each(function () { if (this.dataset.fs) this.setAttribute('font-size', this.dataset.fs / Math.sqrt(k)); });
  });
  svg.call(z);
  if (zooms[key]) svg.call(z.transform, zooms[key].t);
  zooms[key] = { z, svg, t: zooms[key]?.t || d3.zoomIdentity };
  z.on('end', e => { zooms[key].t = e.transform; });
}
function resetZoom(key) { const Z = zooms[key]; if (Z) { Z.t = d3.zoomIdentity; Z.svg.transition().duration(300).call(Z.z.transform, d3.zoomIdentity); } }

/* ------------------------------------------------------------------ Graph 01 */
function drawOrb() {
  const cx = 400, cy = 390;
  $('orbBox').innerHTML = V23.orbits(D, { theme, size: 780, rfrac: 0.36, cx, cy, width: 800, height: 780, interactive: true, range: S.range, background: S.o.bg,
    uncertainty: S.o.unc, layout: S.o.lay, ariRing: S.o.ari, countryLabels: 'all', yearLabels: 'ring', yearSmooth: 10, yearPreferW: 0, fsYear: 13, id: 'i',
    yearAvoid: [{ x0: cx - 100, x1: cx + 100, y0: cy - 40, y1: cy + 44 }], bgOpacity: 0.32, dotR1: 3.6, dotR2: 2.2, dotStroke: 1.2, separation: { fill: 0.6, strokeOp: 0.75, strokeW: 0.8 },
    markers: [{ n: 1, y: 2022, c: 'GR', out: 18 }, { n: 2, y: 2024, c: 'SM', out: 18 }],
    centre: { big: f(F.conAri, 2), lines: ['Between-contest ARI', `same contest, two runs: ${f(F.runAri, 2)}`], fsBig: 40, fs: 12, fsLines: [12.5, 11] } });
  zoomable($('orbBox'), 'orb');
  hi(); yearHi();
}
function orbEvents() {
  const box = $('orbBox');
  box.addEventListener('pointerover', e => {
    const t = e.target, c = t.dataset?.c;
    if (c) { S.hover = c; hi(); showTip(countryTip(c), e); }
    else if (t.dataset?.com !== undefined) showTip(comTip(D.communities[+t.dataset.com]), e);
    else if (t.dataset?.y && (t.classList.contains('yr') || t.classList.contains('ring'))) { S.yearHover = +t.dataset.y; yearHi(); }
    else if (t.closest?.('.ari')) { const a = D.ariMap[+t.closest('.ari').dataset.a]; showTip(`<b>${a.a} → next contest</b><br>Adjusted Rand Index <span class="num">${f(a.ari, 3)}</span> on the ${a.n} countries in both.<br><span class="i2">1 = identical communities, 0 = the agreement expected by chance (a definition, not a test). Two Louvain runs on one contest agree at ${f(F.runAri, 2)} on average.</span>`, e); }
  });
  box.addEventListener('pointermove', e => { if (tip.style.display === 'block') showTip(tip.innerHTML, e); });
  box.addEventListener('pointerout', e => { if (e.target.dataset?.c) { S.hover = null; hi(); } if (S.yearHover !== null) { S.yearHover = null; yearHi(); } hideTip(); });
  box.addEventListener('click', e => { const c = e.target.dataset?.c, y = e.target.dataset?.y; if (c) toggleSel(c); else if (y && e.target.classList.contains('yr')) { S.year = S.year === +y ? null : +y; yearHi(); } });
}
// year focus: highlight the ring, its communities and its label; list the memberships of that contest
function yearHi() {
  const svg = $('orbBox').querySelector('svg'); if (!svg) return;
  const y = S.yearHover ?? S.year;
  svg.classList.toggle('yfocus', y !== null);
  svg.querySelectorAll('.yon').forEach(el => el.classList.remove('yon'));
  if (y !== null) svg.querySelectorAll(`[data-y="${y}"]`).forEach(el => { if (el.matches('.ring,.sec,.yr')) el.classList.add('yon'); });
  const b = $('yearBox');
  if (y === null || y === 2020) { b.style.display = 'none'; return; }
  b.style.display = 'block';
  const cs = (D.comByYear[y] || []).slice().sort((p, q) => q.size - p.size);
  const ari = D.ariMap[y], prev = D.ari.find(x => x.b === y);
  b.innerHTML = `<b>${y}: ${cs.length} communities</b>${S.year === y ? ' <span class="i3">(click the year again to release)</span>' : ''}<table style="margin-top:6px">${cs.map(c => `<tr><td style="text-align:left">${c.members.map(m => S.sel.includes(m) ? `<b>${esc(name(m))}</b>` : esc(name(m))).join(', ')}</td><td>${c.size > 1 ? pct(c.stability) : 'alone'}</td></tr>`).join('')}</table>
  <p class="small" style="margin:6px 0 0">% = certainty: mean share of 100 Louvain runs keeping two members together. ARI with the previous contest: <span class="num">${prev ? f(prev.ari, 2) : '–'}</span>, with the next: <span class="num">${ari ? f(ari.ari, 2) : '–'}</span>.</p>`;
}
function stripKey(a, b) { const k = V23.STYLE[a]?.col.slice(0, 2); return k && V23.STYLE[b]?.col.slice(0, 2) === k ? k : 'db'; }
function drawStrip() {
  const rows = [['GR', 'CY', 'Greece – Cyprus', 'gc'], ['SM', 'IT', 'San Marino – Italy', 'si']];
  if (S.sel.length === 2) { const [a, b] = S.sel; if (!rows.some(r => (r[0] === a && r[1] === b) || (r[0] === b && r[1] === a))) rows.unshift([a, b, `${name(a)} – ${name(b)}`, stripKey(a, b)]); }
  const mk = rows.length === 2 ? [{ row: 0, year: 2022, n: 1 }, { row: 1, year: 2024, n: 2 }] : [{ row: 1, year: 2022, n: 1 }, { row: 2, year: 2024, n: 2 }];
  $('stripBox').innerHTML = V23.strip(D, { theme, rows, markers: mk, labelW: 190, cellW: 50, cellH: 28, top: 18, fs: 12, sumW: 120 });
  $('stripNote').innerHTML = `Cell = share of 100 Louvain runs that put the pair in one community. <b>Outlined</b> = same arc in the graph (the reported partition). – = one of the two is not in that contest. ${S.sel.length === 2 ? '' : 'Select two countries to add their row.'} ① Greece and Cyprus split, 2022–23. ② San Marino joins Italy, 2024–25.`;
}
function countryTip(c) {
  const C = D.countries[c];
  const rows = D.years.map(y => {
    const com = D.memberOf[y + c];
    if (!com) return `<tr><td>${y}</td><td colspan="2" class="i3">did not take part</td></tr>`;
    const ms = com.members.length > 1 ? com.members.filter(m => m !== c).reduce((s, m) => s + V23.co(D, y, c, m), 0) / (com.members.length - 1) : 1;
    return `<tr><td>${y}</td><td class="num">${pct(ms)}</td><td class="i3" style="font-size:11px">${esc(com.members.filter(m => m !== c).join(' '))}</td></tr>`;
  }).join('');
  return `<b>${esc(C.name)}</b><br><span class="i2">expected 10s and 12s received (popularity) ${f(C.pop, 1)}</span>
  <table style="font-size:12px;margin-top:4px">${rows}</table><span class="i3" style="font-size:11px">% = share of 100 runs in which it stays with its community partners</span>`;
}
function comTip(c) {
  return `<b>${c.year}: community of ${c.size}</b><br>${c.members.map(name).map(esc).join(', ')}<br>
  Certainty <span class="num">${pct(c.stability)}</span> (${V23.stabClass(c.stability ?? 1)}) · pairs <span class="num">${pct(c.min_pair)}–${pct(c.max_pair)}</span><br>
  <span class="i2">Mean share of 100 Louvain runs that keep two members together: how sure the algorithm is, not how strong an alliance is.</span>`;
}

/* ------------------------------------------------------------------ Graph 02 */
function aFilter(p) {
  const A = S.a;
  if (A.sig === 'sig' && !p.sig) return false;
  if (A.sign === 'pos' && !(p.z > 0)) return false;
  if (A.sign === 'neg' && !(p.z < 0)) return false;
  if (p.n < A.nmin) return false;
  if (A.src && p.f !== A.src) return false;
  if (A.dst && p.t !== A.dst) return false;
  return true;
}
function drawAno() {
  const me = D.pairIndex['ME>RS'];
  if (S.view === 'escape') {
    $('anoBox').innerHTML = V23.escape(D, { theme, w: 720, h: 470, fs: 12, dot: 2.5, sigR: 5, ymax: 5.05, cutX: -2.4, filter: aFilter, margin: { l: 90, r: 14, t: 6, b: 60 },
      axisTitles: true, sigTextLeft: true, yTitle: 66, posOp: 0.62, negOp: 0.7, negW: 0.8, sigText: 'significant after FDR',
      cutText: `FDR 5% threshold: p ≤ ${D.escape.bh.p_cutoff.toExponential(2).replace('e-4', ' × 10⁻⁴')}`,
      labels: [
        { p: 'CY>GR', text: 'Cyprus → Greece', dx: -6, dy: -22, anchor: 'end' },
        { p: 'GR>CY', text: 'Greece → Cyprus', dx: -4, dy: 34, anchor: 'end' },
        { p: 'SM>IT', text: 'San Marino → Italy', dx: -50, dy: -22, anchor: 'end' },
        { p: 'ME>RS', text: ['Montenegro → Serbia', `z = ${f(me.z, 2)}, but ${me.o} of ${me.n} finals: q = ${f(me.q, 2)}.`, 'Large deviation does not necessarily', 'mean strong statistical evidence.'], dx: -200, dy: -8, anchor: 'end' },
      ],
      notes: [{ x: 704, y: 470 - 70, text: `← ${D.escape.zero_top_votes} pairs never gave a top vote (p = 1)`, anchor: 'end', col: 'ink3' }] });
    $('anoNote').innerHTML = `x: how many standard deviations a pair’s 10s and 12s sit from what popularity predicts. y: how often 10,000 popularity-only replays did at least as well. Benjamini–Hochberg at 5% is a cut-off on p, so significance is everything above the dashed line. The three significant pairs reach the smallest p that 10,000 replays can show; a re-run with 100,000 keeps the same three.`;
  } else {
    const labels = F.sig.map(p => ({ p: p.f + '>' + p.t, text: `${name(p.f)} → ${name(p.t)}`, dx: 14, dy: p.f === 'CY' ? 12 : -8 }));
    labels.push({ p: 'ME>RS', text: 'Montenegro → Serbia: not significant', dx: 12, dy: 10 });
    $('anoBox').classList.add('v2dark');
    $('anoBox').innerHTML = V2.anomaly(D, { size: 600, filter: aFilter, labels, regionPad: 40, fsSrc: 8, fsLab: 10 });
    $('anoNote').innerHTML = `Version 2 view, kept for exploration. Centre = what popularity predicts; radius = √|z|; angle = voting country, grouped by region. Filled dots: more top votes than expected; open rings: fewer; white ring: significant. Same data and the same significance as Statistical Escape.`;
  }
  if (S.view === 'escape') $('anoBox').classList.remove('v2dark');
  $('hists').style.display = S.view === 'escape' ? '' : 'none';
  document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === S.view)));
  zoomable($('anoBox'), 'ano');
  hi();
}
function classify(p) {
  if (p.sig) return 'Significant after FDR 5%: more top votes than the popularity-only null model explains';
  if (p.o === 0) return 'No top vote given (p = 1)';
  if (p.z > 0) return `Above expectation, not significant (q = ${f(p.q, 2)}): not distinguishable from the popularity-only null model`;
  return 'At or below expectation';
}
function pairTip(p) {
  return `<b>${esc(name(p.f))} → ${esc(name(p.t))}</b><br>10s and 12s: <span class="num">${p.o}</span> of ${p.n} finals · expected <span class="num">${f(p.mu, 2)}</span><br>z = <span class="num">${f(p.z, 2)}</span> · p = <span class="num">${fmtP(p.p)}</span> · q = <span class="num">${f(p.q, 3)}</span><br>${p.sig ? '<b>Significant after FDR (5%)</b>' : '<span class="i2">Not distinguishable from the popularity null model in this analysis.</span>'}`;
}
function pairDetail(p) {
  const rev = D.pairIndex[p.t + '>' + p.f];
  $('pairBox').innerHTML = `<b>${esc(name(p.f))} → ${esc(name(p.t))}</b> ${p.sig ? '<span class="gc" style="font-weight:700"> · significant</span>' : '<span class="i3"> · not significant</span>'}
  <div style="margin-top:6px">${V23.nullHist(D, p, { theme, w: 320, h: 140, fs: 11 })}</div>
  <div style="margin:4px 0;overflow-x:auto">${V23.voteMatrix(D, { theme, id: 'pd', w: 420, labelW: 0.01, cellW: 30, rowH: 30, barW: 54, fs: 11, rows: [{ p: p.f + '>' + p.t, col: p.sig ? 'gc' : 'ink2' }] }).replace(/<text x="0"[^>]*>[^<]*<\/text>/g, '')}</div>
  <p class="small" style="margin:0 0 6px">Points given in every final (filled = 10 or 12, – = not both in the final).</p>
  <p class="small" style="margin:4px 0 8px">Bars: the count of 10s and 12s in each of 10,000 contests replayed by popularity alone (real simulation output).</p>
  <table style="margin:2px 0 6px"><tr><td>Observed O · expected E · finals n</td><td>${p.o} · ${f(p.mu, 2)} · ${p.n}</td></tr><tr><td>p · q</td><td>${fmtP(p.p)} · ${f(p.q, 3)}</td></tr></table><p class="small" style="margin:0 0 6px">${classify(p)}</p>
  <details><summary>All numbers</summary><table>
  <tr><td>Shared finals (eligible chances)</td><td>${p.n}</td></tr><tr><td>Observed 10s and 12s, O</td><td>${p.o}</td></tr>
  <tr><td>Expected, μ</td><td>${f(p.mu, 3)}</td></tr><tr><td>Simulated SD, σ</td><td>${f(p.sd, 3)}</td></tr>
  <tr><td>z = (O − μ)/σ</td><td>${f(p.z, 2)}</td></tr><tr><td>Raw Monte Carlo p, one-sided, (k + 1)/(N + 1)</td><td>${fmtP(p.p)}</td></tr><tr><td>Benjamini–Hochberg q</td><td>${f(p.q, 3)}</td></tr>
  ${rev ? `<tr><td>Reverse, ${esc(p.t)} → ${esc(p.f)}</td><td>${rev.o}/${rev.n}, q ${f(rev.q, 2)}</td></tr>` : ''}</table></details>`;
}
function anoEvents() {
  const box = $('anoBox');
  box.addEventListener('pointerover', e => {
    const k = e.target.dataset?.p, c = e.target.dataset?.c;
    if (k) { const p = D.pairIndex[k]; S.hover = [p.f, p.t]; hi(); showTip(pairTip(p), e); }
    else if (c) { S.hover = c; hi(); showTip(`<b>${esc(name(c))}</b> as the voting country`, e); }
  });
  box.addEventListener('pointermove', e => { if (tip.style.display === 'block') showTip(tip.innerHTML, e); });
  box.addEventListener('pointerout', () => { S.hover = null; hi(); hideTip(); });
  box.addEventListener('click', e => {
    const k = e.target.dataset?.p; if (!k) return;
    if (e.shiftKey) { if (!S.a.cmp.includes(k)) S.a.cmp.push(k); drawCmpPairs(); return; }
    selectPair(D.pairIndex[k]);
  });
}
function selectPair(p) { S.pair = p.f + '>' + p.t; S.sel = [p.f, p.t]; pairDetail(p); update(); }
function drawCmpPairs() {
  const b = $('cmpPairs');
  if (!S.a.cmp.length) { b.style.display = 'none'; return; }
  b.style.display = 'block';
  b.innerHTML = `<b>Compared pairs</b><table>${S.a.cmp.map(k => { const p = D.pairIndex[k]; return `<tr><td>${esc(p.f)} → ${esc(p.t)}</td><td>${p.o}/${p.n} · μ ${f(p.mu, 2)} · z ${f(p.z, 1)} · q ${f(p.q, 2)}${p.sig ? ' ✓' : ''}</td></tr>`; }).join('')}</table><button type="button" id="cmpClear" style="min-height:36px;margin-top:6px">Clear comparison</button>`;
  $('cmpClear').onclick = () => { S.a.cmp = []; drawCmpPairs(); };
}

/* ------------------------------------------------------------------ Graph 03 */
function drawTwo() {
  const off = { GR: [9, -1, 'start'], CY: [-7, -1, 'end'], SM: [-2, 30, 'end'], IT: [-9, -2, 'end'], SE: [0, 0] };
  const o = { w: 400, h: 440, pad: 22, rmax: 14, fsNode: 13, labelOff: off };
  $('graA').innerHTML = V23.gravity2(D, { ...o, theme, mode: 'observed', id: 'A' });
  $('graB').innerHTML = V23.gravity2(D, { ...o, theme, mode: 'sig', id: 'B', arrow: 4.6, outline: ['SE'] });
  $('zooms').innerHTML = `<div style="width:100%">${V23.voteMatrix(D, { theme, id: 'z', w: 640, labelW: 150, cellW: 30, rowH: 30, barW: 70, fs: 12, rows: [
    { p: 'GR>CY', col: 'gc', tag: 'significant' }, { p: 'CY>GR', col: 'gc', tag: 'significant' }, { p: 'SM>IT', col: 'si', tag: 'significant, one way' }, { p: 'FI>SE', col: 'sw', tag: 'not significant: Sweden is popular' }] })}
    <p class="small" style="margin:4px 0 0">Filled = 10 or 12 · ring = 1–8 points · dot = 0 · – = not both in that final. Bars: actual top votes and, hatched, the popularity-only expectation.</p></div>`;
  zoomable($('graA'), 'gA'); zoomable($('graB'), 'gB');
  hi();
}
function gFilter(p, w) {
  const G = S.g;
  if (!G.pos && w > 0) return false;
  if (!G.neg && w < 0) return false;
  return Math.abs(w) >= G.wmin;
}
function drawGra() {
  const mode = S.g.mode === 'blend' ? 'residual' : S.g.mode;
  $('graBox').innerHTML = V2.gravity(D, { w: 760, h: 600, mode, lambda: S.g.lam, filter: gFilter, size: S.g.size, rmax: 14, fsNode: 9, wscale: 0.9, id: 'i', minw: S.g.wmin, arrow: 3.5 });
  zoomable($('graBox'), 'gra');
  document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === S.g.mode)));
  $('lam').value = S.g.lam; $('lamv').textContent = f(S.g.lam, 2);
  $('gSize').setAttribute('aria-pressed', String(S.g.size === 'pr'));
  const ln = (col, dash, w = 2) => `<svg width="42" height="12"><line x1="2" y1="6" x2="40" y2="6" stroke="${col}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ''}/></svg>`;
  const m = S.g.mode, rows = [];
  if (m === 'observed') rows.push([ln('#C9C2B4'), 'Observed: width = 10s and 12s given, 2016–2025']);
  if (m === 'expected') rows.push([ln('#D6AD68', '3 2'), 'Expected under the popularity null model (simulated)']);
  if (m === 'residual' || m === 'blend') rows.push([ln('#E8E1D3'), 'More than popularity predicts (O − λE > 0)'], [ln('#6f8fb8', '2.5 2'), 'Less than popularity predicts']);
  if (m === 'sig') rows.push([ln('#F06A9B', '', 3), 'The 3 pairs significant after FDR 5%']);
  rows.push([`<svg width="42" height="22"><circle cx="11" cy="11" r="4" fill="#657487"/><circle cx="30" cy="11" r="9" fill="#657487"/></svg>`, S.g.size === 'pr' ? 'Node area: PageRank of the 2016–2025 jury network (centrality, not popularity)' : 'Node area: popularity']);
  $('graKey').innerHTML = rows.map(([a, b]) => `${a}<span>${b}</span>`).join('');
  hi();
}
function graEvents() {
  for (const id of ['graA', 'graB', 'graBox']) {
    const box = $(id);
    box.addEventListener('pointerover', e => {
      const k = e.target.dataset?.p, c = e.target.dataset?.c;
      if (k) { const p = D.pairIndex[k]; S.hover = [p.f, p.t]; hi(); showTip(pairTip(p) + `<br><span class="i2">Residual O − E = ${f(p.o - p.mu, 2)}</span>`, e); }
      else if (c) { S.hover = c; hi(); const C = D.countries[c]; showTip(`<b>${esc(C.name)}</b><br>Expected 10s and 12s received (popularity): <span class="num">${f(C.pop, 1)}</span><br>Observed: <span class="num">${D.pairs.filter(p => p.t === c).reduce((s, p) => s + p.o, 0)}</span>`, e); }
    });
    box.addEventListener('pointermove', e => { if (tip.style.display === 'block') showTip(tip.innerHTML, e); });
    box.addEventListener('pointerout', () => { S.hover = null; hi(); hideTip(); });
    box.addEventListener('click', e => { const k = e.target.dataset?.p, c = e.target.dataset?.c; if (k) selectPair(D.pairIndex[k]); else if (c) toggleSel(c); });
  }
}

/* ------------------------------------------------------------------ shared highlighting */
function hi() {
  if (!D) return;
  const set = new Set([...(S.sel || []), ...(Array.isArray(S.hover) ? S.hover : S.hover ? [S.hover] : [])]);
  const on = set.size > 0;
  for (const id of ['orbBox', 'anoBox', 'graA', 'graB', 'graBox']) {
    const svg = $(id)?.querySelector('svg'); if (!svg) continue;
    svg.classList.toggle('focus', on);
    svg.querySelectorAll('.on,.rev').forEach(el => el.classList.remove('on', 'rev'));
    if (!on) continue;
    svg.querySelectorAll('[data-c]').forEach(el => { if (set.has(el.dataset.c)) el.classList.add('on'); });
    svg.querySelectorAll('[data-p]').forEach(el => {
      const [a, b] = el.dataset.p.split('>');
      if (S.pair && !S.hover) {
        if (el.dataset.p === S.pair) el.classList.add('on');
        else if (el.dataset.p === S.pair.split('>').reverse().join('>')) el.classList.add('rev');
        return;
      }
      const both = set.size >= 2 ? set.has(a) && set.has(b) : set.has(a) || set.has(b);
      if (!both) return;
      if (id === 'graBox' && S.sel.length && !S.hover) {
        if (S.g.dir === 'out' && !set.has(a)) return;
        if (S.g.dir === 'in' && !set.has(b)) return;
      }
      el.classList.add('on');
    });
  }
}
function toggleSel(c) {
  S.pair = null;
  if (S.sel.includes(c)) S.sel = S.sel.filter(x => x !== c);
  else S.sel = [...S.sel, c].slice(-2);
  update();
}
function update() { selBar(); cmpPanel(); drawStrip(); hi(); yearHi(); }
function selBar() {
  $('selChips').innerHTML = S.sel.length ? S.sel.map(c => `<span class="chip" style="border-color:${V23.STYLE[c] ? T[V23.STYLE[c].col] : '#2A3849'}">${esc(name(c))}</span>`).join('') : '<span class="i3">none: hover or click a country or a pair</span>';
  let t = '';
  if (S.sel.length === 2) {
    const [a, b] = S.sel;
    t = [a + '>' + b, b + '>' + a].map(k => { const p = D.pairIndex[k]; return p ? `${esc(k.replace('>', ' → '))}: ${p.o}/${p.n}, expected ${f(p.mu, 2)}, ${p.sig ? '<b>significant</b>' : 'not significant'}` : `${esc(k.replace('>', ' → '))}: under 3 shared finals`; }).join(' · ');
  }
  $('selPair').innerHTML = t;
}
function cmpPanel() {
  const b = $('cmp');
  if (S.sel.length === 1) { b.style.display = 'block'; b.innerHTML = countryTip(S.sel[0]); return; }
  if (S.sel.length !== 2) { b.style.display = 'none'; return; }
  b.style.display = 'block';
  const [x, y] = S.sel;
  const rows = D.years.map(yr => {
    const v = V23.co(D, yr, x, y), same = V23.sameCom(D, yr, x, y);
    return `<div class="cobar"><span>${yr}</span><span class="bar"><i style="width:${v === null ? 0 : v * 100}%"></i></span><span>${v === null ? 'absent' : pct(v)}</span><span>${same === null ? '' : same ? '●' : '○'}</span></div>`;
  }).join('');
  b.innerHTML = `<b>${esc(name(x))} and ${esc(name(y))}</b><p class="small" style="margin:4px 0 8px">Bar: share of 100 Louvain runs with both in one community. ● same community in the reported partition, ○ different.</p>${rows}`;
}

/* ------------------------------------------------------------------ controls */
function initControls() {
  const opts = D.years.map(y => `<option>${y}</option>`).join('');
  $('y0').innerHTML = opts; $('y1').innerHTML = opts; $('y1').value = 2025;
  const setRange = () => { let a = +$('y0').value, b = +$('y1').value; if (a > b) [a, b] = [b, a]; S.range = [a, b]; drawOrb(); };
  $('y0').onchange = setRange; $('y1').onchange = setRange;
  let timer = null, idx = 0;
  const stop = () => { clearInterval(timer); timer = null; $('play').textContent = 'Play'; };
  const tick = () => { idx++; if (idx >= D.years.length) { stop(); return; } S.range = [2016, D.years[idx]]; $('y0').value = 2016; $('y1').value = D.years[idx]; drawOrb(); };
  const start = () => { $('play').textContent = 'Pause'; timer = setInterval(tick, 1300 / +$('speed').value); };
  $('play').onclick = () => { if (timer) return stop(); if (S.range[1] === 2025) { idx = 0; S.range = [2016, 2016]; $('y0').value = 2016; $('y1').value = 2016; drawOrb(); } else idx = D.years.indexOf(S.range[1]); start(); };
  $('restart').onclick = () => { stop(); idx = 0; S.range = [2016, 2016]; $('y0').value = 2016; $('y1').value = 2016; drawOrb(); start(); };
  $('speed').onchange = () => { if (timer) { clearInterval(timer); start(); } };
  $('tBg').onclick = () => { S.o.bg = !S.o.bg; $('tBg').setAttribute('aria-pressed', String(S.o.bg)); drawOrb(); };
  $('tAri').onclick = () => { S.o.ari = !S.o.ari; $('tAri').setAttribute('aria-pressed', String(S.o.ari)); drawOrb(); };
  $('unc').onchange = () => { S.o.unc = $('unc').value; drawOrb(); };
  $('lay').onchange = () => { S.o.lay = $('lay').value; drawOrb(); };
  $('oReset').onclick = () => { stop(); S.range = [2016, 2025]; $('y0').value = 2016; $('y1').value = 2025; S.year = null; S.o = { bg: true, ari: false, unc: 'v22', lay: 'opt' }; $('unc').value = 'v22'; $('lay').value = 'opt'; $('tBg').setAttribute('aria-pressed', 'true'); $('tAri').setAttribute('aria-pressed', 'false'); S.sel = []; S.pair = null; drawOrb(); resetZoom('orb'); update(); };
  const codes = Object.keys(D.countries).sort((a, b) => name(a).localeCompare(name(b)));
  $('countryList').innerHTML = codes.map(c => `<option value="${esc(name(c))}">`).join('');
  $('search').addEventListener('change', () => { const v = $('search').value.trim().toLowerCase(); const c = codes.find(k => name(k).toLowerCase() === v || k.toLowerCase() === v); if (c && !S.sel.includes(c)) toggleSel(c); $('search').value = ''; });

  document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { S.view = b.dataset.v; drawAno(); });
  const srcs = [...new Set(D.pairs.map(p => p.f))].sort((a, b) => name(a).localeCompare(name(b)));
  const dsts = [...new Set(D.pairs.map(p => p.t))].sort((a, b) => name(a).localeCompare(name(b)));
  $('aSrc').innerHTML = '<option value="">any country</option>' + srcs.map(c => `<option value="${c}">${esc(name(c))}</option>`).join('');
  $('aDst').innerHTML = '<option value="">any country</option>' + dsts.map(c => `<option value="${c}">${esc(name(c))}</option>`).join('');
  const aset = () => { Object.assign(S.a, { src: $('aSrc').value, dst: $('aDst').value, sig: $('aSig').value, sign: $('aSign').value, nmin: +$('aN').value }); $('aNv').textContent = S.a.nmin; drawAno(); };
  ['aSrc', 'aDst', 'aSig', 'aSign'].forEach(i => $(i).onchange = aset);
  $('aN').oninput = aset;
  $('aReset').onclick = () => { Object.assign(S.a, { sig: 'all', sign: 'all', nmin: 3, src: '', dst: '', cmp: [] }); ['aSrc', 'aDst'].forEach(i => $(i).value = ''); $('aSig').value = 'all'; $('aSign').value = 'all'; $('aN').value = 3; $('aNv').textContent = 3; drawCmpPairs(); drawAno(); resetZoom('ano'); };

  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { stopG(); S.g.mode = b.dataset.m; S.g.lam = b.dataset.m === 'residual' ? 1 : 0; drawGra(); });
  $('lam').oninput = () => { stopG(); S.g.lam = +$('lam').value; S.g.mode = S.g.lam === 0 ? 'observed' : 'blend'; drawGra(); };
  $('gDir').onchange = () => { S.g.dir = $('gDir').value; hi(); };
  $('gPos').onclick = () => { S.g.pos = !S.g.pos; $('gPos').setAttribute('aria-pressed', String(S.g.pos)); drawGra(); };
  $('gNeg').onclick = () => { S.g.neg = !S.g.neg; $('gNeg').setAttribute('aria-pressed', String(S.g.neg)); drawGra(); };
  $('gMin').oninput = () => { S.g.wmin = +$('gMin').value; $('gMinv').textContent = f(S.g.wmin, 2); drawGra(); };
  $('gSize').onclick = () => { S.g.size = S.g.size === 'pop' ? 'pr' : 'pop'; drawGra(); };
  $('gPlay').onclick = () => playG();
  $('gReset').onclick = () => { stopG(); Object.assign(S.g, { mode: 'observed', lam: 0, dir: 'both', pos: true, neg: true, wmin: 0.05, size: 'pop' }); $('gDir').value = 'both'; $('gMin').value = 0.05; $('gMinv').textContent = '0.05'; $('gPos').setAttribute('aria-pressed', 'true'); $('gNeg').setAttribute('aria-pressed', 'true'); drawGra(); resetZoom('gra'); };
  $('selClear').onclick = () => { S.sel = []; S.pair = null; S.year = null; update(); };
  $('themeBtn').onclick = () => setTheme(theme === 'dark' ? 'light' : 'dark');
  document.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
    const svg = $(b.dataset.copy).querySelector('svg');
    try { await navigator.clipboard.writeText(svg.outerHTML); $('copyMsg').textContent = 'SVG copied.'; } catch { $('copyMsg').textContent = 'Copy was refused here; use the SVG links above.'; }
  });
}
let gTimer = null;
function stopG() { if (gTimer) { cancelAnimationFrame(gTimer); gTimer = null; } }
function playG(done) {
  stopG();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const steps = [['observed', 0, 1400], ['expected', 0, 1600], ['blend', 'ramp', 2600], ['sig', 0, 1]];
  let i = 0, t0 = performance.now();
  const frame = now => {
    const [m, l, dur] = steps[i];
    const u = Math.min((now - t0) / dur, 1);
    S.g.mode = m; S.g.lam = l === 'ramp' ? (reduce ? 1 : u) : m === 'blend' ? 1 : 0;
    drawGra();
    if (u >= 1 || reduce) { i++; t0 = now; if (i >= steps.length) { gTimer = null; done && done(); return; } }
    gTimer = requestAnimationFrame(frame);
  };
  gTimer = requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ keys, cards, methods */
function orbKey() {
  const LS = c => V23.lineSwatch(T, c, 38);
  const arcs = [[0.95, '≥ 80% of runs'], [0.62, '50–80%'], [0.38, `under 50%, dashed and hatched (${F.lowStab} of ${F.nCom})`]];
  $('orbKey').innerHTML = arcs.map(([s, t], i) => `${V23.arcSwatch(T, s, 'v22', 'k' + i)}<span>Community certainty: ${t}</span>`).join('') +
    `<span></span><span style="display:grid;grid-template-columns:40px minmax(0,1fr) 40px minmax(0,1fr);gap:4px 8px;align-items:center;margin-top:4px">${[['GR', '<b class="gc">Greece</b>'], ['CY', '<b class="gc">Cyprus</b>'], ['SM', '<b class="si">San Marino</b>'], ['IT', '<b class="si">Italy</b>'], ['DE', 'Germany'], ['BE', 'Belgium'], ['SE', 'Sweden']].map(([c, t]) => LS(c) + `<span>${t}</span>`).join('')}<svg width="38" height="10"><line x1="1" y1="5" x2="37" y2="5" stroke="${T.bgLine}" stroke-opacity=".7"/></svg><span>Others</span></span>`;
}
const CASES = [
  { sel: ['GR', 'CY'], pair: 'GR>CY', col: 'gc', tag: 'Beyond popularity, both ways', h: 'Greece and Cyprus' },
  { sel: ['SM', 'IT'], pair: 'SM>IT', col: 'si', tag: 'Beyond popularity, one way', h: 'San Marino and Italy' },
  { sel: ['DE', 'BE'], col: 'db', tag: 'Same community, no exceptional votes', h: 'Germany and Belgium' },
  { sel: ['SE'], col: 'sw', tag: 'Popular, not exceptional', h: 'Sweden' },
];
function cards() {
  const g = D.pairIndex['GR>CY'], c = D.pairIndex['CY>GR'], s = D.pairIndex['SM>IT'], r = D.pairIndex['IT>SM'];
  const txt = [
    `Same community in ${F.grcy[0]} of ${F.grcy[1]} contests, apart in 2022–23. Each gave the other a 10 or 12 in ${g.o} of ${g.n} and ${c.o} of ${c.n} finals; popularity predicts ${f(g.mu, 2)} and ${f(c.mu, 2)}. Both significant (q = ${f(g.q, 3)}).`,
    `San Marino gave Italy a 10 or 12 in ${s.o} of ${s.n} finals (expected ${f(s.mu, 2)}, significant). ${r ? `Italy → San Marino: ${r.o} of ${r.n}, not significant.` : 'Italy → San Marino has fewer than 3 shared finals, so it was not tested.'} Same community only in 2016 (in ${pct(F.smitCo[0][1])} of runs), 2024 and 2025.`,
    `Same community in ${F.debe[0]} of ${F.debe[1]} contests, yet ${F.debeTop} top votes either way. Co-membership comes from many medium scores to the same countries, not from votes for each other.`,
    `Juries gave Sweden ${F.seIn.o} 10s and 12s; popularity alone predicts ${f(F.seIn.mu, 0)}. None of the ${F.seIn.n} pairs into Sweden is significant on its own. Not significant here does not prove there is no preference.`,
  ];
  $('cards').innerHTML = CASES.map((k, i) => `<button type="button" class="card" data-i="${i}" style="border-top:3px solid ${T[k.col]}"><span class="tag">${k.tag}</span><h3 style="color:${T[k.col]}">${k.h}</h3>${esc(txt[i])}</button>`).join('');
  $('cards').onclick = e => { const b = e.target.closest('.card'); if (!b) return; pickCase(+b.dataset.i); $('time').scrollIntoView({ behavior: 'smooth' }); };
}
function pickCase(i) {
  const k = CASES[i];
  S.sel = [...k.sel]; S.pair = k.pair || null; S.hover = null;
  if (k.pair) pairDetail(D.pairIndex[k.pair]);
  update();
}
function methods() {
  const M = D.meta, L = D.layout;
  const opt = L.metrics.find(m => m.layout === L.chosen), rnd = L.metrics.find(m => m.layout.startsWith('Random (mean'));
  const R = D.layout_refined.metrics, ra = R.find(x => x.layout.startsWith('Version 2 (')), rb = R.find(x => x.layout.startsWith('Version 2.1'));
  const sec = (t, body, open) => `<details${open ? ' open' : ''}><summary>${t}</summary><div class="inner">${body}</div></details>`;
  const cols = ['crossings', 'mean_disp_deg', 'order_stability', 'J', 'runtime_s'];
  const sd = L.metrics.find(m => m.layout === 'Random (sd)');
  const table = `<div class="scroll"><table class="m"><thead><tr><th>Layout</th><th>Crossings</th><th>Mean turn (°)</th><th>Order kept</th><th>J</th><th>Time (s)</th></tr></thead><tbody>${L.metrics.filter(m => m.layout !== 'Random (sd)').map(m => `<tr class="${m.layout === L.chosen ? 'best' : ''}"><td>${esc(m.layout)}${m.layout === L.chosen ? ' (used)' : ''}</td>${cols.map(c => `<td class="num">${c === 'crossings' ? Math.round(m[c]) + (m.layout.startsWith('Random') ? ' ± ' + Math.round(sd[c]) : '') : c === 'order_stability' ? pct(m[c]) : f(m[c], c === 'J' ? 3 : c === 'runtime_s' ? 2 : 1)}</td>`).join('')}</tr>`).join('')}
  <tr><td>Version 1 straight storyline</td><td class="num">${L.v1_linear_crossings}</td><td colspan="4" class="l i3">different geometry; the crossing count is the same definition</td></tr></tbody></table></div>`;
  $('methodsText').innerHTML =
    sec('What V2.3 changed, and why', `<p>Version 2.3 adds two things from Version 1 to Version 2.2: a vote-by-vote matrix (the points each jury gave in every final, so the three exceptions can be checked by eye) and a direct answer in the headline. Numbered markers ① ② link two moments on the orbit to the same cells of the persistence strip.</p><p>Version 2.2, the base, is the final competition edition. It keeps every analysis of Version 2.1 and changes the presentation: light theme by default (dark kept as an alternative), community arcs with outlines, years written on their own rings at angles chosen by a search that keeps them off the four highlighted lines, one label per pair, a community persistence strip for any two countries, plain-language axis titles on Statistical Escape with the null distributions moved out of the plot, and a schematic for the three significant directions. Every printed number was recomputed in an audit. <a href="audit.html" target="_blank" rel="noopener">Audit, changes and evaluation</a>.</p>`, true) +
    sec('Data', `<p>Jury votes of the nine Grand Finals 2016–2025 (no contest in 2020); ${M.votes.toLocaleString('en')} votes after removing 172 results of juries replaced by substitutes. A <i>top vote</i> is a 10 or a 12.</p>`) +
    sec('Communities, certainty and ARI', `<p>For each contest an undirected graph with weight = points/12 over both directions. Louvain (Blondel et al. 2008), best modularity of 20 seeds = the reported partition. Run again with ${M.runs} seeds:</p><span class="eq">P_ij(t) = (1/R) Σ_r 1[c_i(t,r) = c_j(t,r)],  R = ${M.runs}</span><p>Certainty of a community = mean P_ij over its members: ${pct(F.meanStab)} on average (${pct(F.minStab)}–${pct(F.maxStab)}). ARI between consecutive contests averages ${f(F.conAri, 2)}; between two runs on the same contest ${f(F.runAri, 2)}. Between-edition differences substantially exceed within-edition variability. This is a comparison, not a statistical test of change.</p><p>Co-membership is not a voting relationship: Germany and Belgium share a community in ${F.debe[0]} of ${F.debe[1]} contests with ${F.debeTop} top votes between them.</p>`) +
    sec('Popularity null model and Statistical Escape', `<p>Each final is replayed ${M.sims.toLocaleString('en')} times (seed ${M.seed}). Every jury gives its two top votes, without replacement, to finalists other than itself, with probability ∝ each finalist's total points + 1. Per directed pair: O, μ, σ and p = (#{sim ≥ O} + 1)/(${M.sims.toLocaleString('en')} + 1). ${M.tested.toLocaleString('en')} pairs with ≥ ${M.min_opps} shared finals; Benjamini–Hochberg FDR ${M.fdr * 100}% → ${M.significant} significant. The cut-off is p ≤ ${D.escape.bh.p_cutoff.toExponential(2)}; the next-smallest p is ${D.escape.bh.p_next.toExponential(1)}.</p><span class="eq">z_ij = (O_ij − μ_ij) / σ_ij</span><p>Axes: x = z (more or fewer top votes than popularity predicts), y = −log₁₀ p. Of three candidate y-axes (shared finals, observed count, p), only p makes the FDR result a single horizontal line and separates the significant pairs from far-out non-significant ones such as Montenegro → Serbia (z = ${f(D.pairIndex['ME>RS'].z, 2)}, q = ${f(D.pairIndex['ME>RS'].q, 2)}). Positive residual ≠ significant ≠ causal loyalty.</p>`) +
    sec('Gravity Filter', `<p>Observed O_ij, expected E_ij = μ_ij, residual R_ij = O_ij − E_ij, over 2016–2025. The left network shows every directed pair with at least one top vote, in three strengths (≥ 3, 2, 1). The right network keeps only the ${M.significant} significant pairs. Residuals and significance are different operations: the advanced panel shows the residual network, where many edges are positive but not significant. Positions: one Kamada–Kawai layout of the observed network (edge length 1/w, distances from the centre square-rooted), used in every state. Node area ∝ Σ_i μ_ij.</p>`) +
    sec('Alliance Orbits layout and benchmark', `<p>Radius = calendar year (2020 empty). Each country takes one slot, so arc length ∝ community size. Lines turn the shorter way with the same easing, so crossings can be counted exactly. The optimiser chooses only the cyclic order of communities and the order inside each, never membership, minimising</p><span class="eq">J = C/C₀ + D/D₀ + 0.5·S/S₀ + 0.5·B/B₀</span><p>(crossings, displacement, order flips, bends; each divided by its mean over 200 random layouts). Circular barycentric sweeps, then hill climbing; simulated annealing found nothing better. ${opt.crossings} crossings vs ${Math.round(rnd.crossings)} for random orders (−${Math.round(F.lessThanRandom * 100)}%) and ${L.v1_linear_crossings} for the Version 1 storyline (−${Math.round(F.lessThanV1 * 100)}%).</p>${table}<p>A variant that also penalises crossings and turning of the four highlighted lines (weight ${D.layout_refined.w_f}) cuts their crossings ${ra.focus_crossings} → ${rb.focus_crossings} but raises the total ${ra.crossings} → ${rb.crossings}. The poster keeps the all-lines layout; "More options" above switches to the variant. Fewer crossings is an algorithmic score; we did not run a user study.</p>`) +
    sec('What is new, and limitations', `<p>Established: Louvain, ARI, Monte Carlo null models, FDR, stress layouts, storyline crossing reduction by sweeps (Tanahashi &amp; Ma 2012). Adapted: the sweep to a circle with an exact cyclic crossing count. New combination: per-community uncertainty drawn in the layout, and three linked views that share one null model. We did not run a systematic literature search.</p><p>Three to nine finals per pair is little data: not significant ≠ no preference. The null model knows popularity, not songs or diaspora. Communities depend on Louvain's resolution.</p>`) +
    sec('Version 1, Version 2 and Version 2.1', `<div class="scroll"><table class="m"><thead><tr><th>Question</th><th>Version 1</th><th>Version 2</th><th>Version 2.1</th></tr></thead><tbody>
    <tr><td>Time</td><td class="l">Straight storyline (${L.v1_linear_crossings} crossings)</td><td class="l">Radial orbits (${opt.crossings}), all lines equal, years and ARI on one axis</td><td class="l">Same layout; 3 line tiers, horizontal names, year ruler, ARI ${f(F.conAri, 2)} in the centre, 4 annotations at real places</td></tr>
    <tr><td>Chance</td><td class="l">5 pairs, observed vs expected bars</td><td class="l">All ${M.tested.toLocaleString('en')} pairs on a radial map; significance by outline</td><td class="l">Same pairs on z × p axes; significance = one line; radial map kept as an option</td></tr>
    <tr><td>Popularity</td><td class="l">Map of strong pairs</td><td class="l">Four small network states</td><td class="l">Two large states (observed → significant); four states in an advanced panel</td></tr></tbody></table></div><p>Versions 2.2 and 2.3 keep the Version 2.1 analyses; see the audit page for every change. <a href="comparison_v1_v22_v23.png" target="_blank" rel="noopener">Version 1, 2.2 and 2.3 side by side</a></p>`);
}
function links() {
  const L = [['poster_v23.pdf', 'Poster PDF (A0, light)'], ['poster_v23_dark.pdf', 'Poster PDF (A0, dark alternative)'], ['poster_v23.svg', 'Poster SVG'], ['poster_v23.png', 'Poster PNG (high resolution)'], ['poster_v23_web.png', 'Poster PNG (1061 × 1500)'],
    ['g01_alliance_orbits.svg', 'Graph 01 SVG'], ['g01b_persistence_strip.svg', 'Persistence strip SVG'], ['g02_statistical_escape.svg', 'Graph 02 SVG'], ['g03_gravity_filter.svg', 'Graph 03 SVG'], ['audit.html', 'Audit, changes and evaluation'], ['comparison_v1_v22_v23.png', 'V1 · V2.2 · V2.3 side by side'], ['cvd_check.png', 'Colour-vision simulation']];
  $('links').innerHTML = L.map(([h, t]) => `<a href="${BASE + h}" target="_blank" rel="noopener">${t}</a>`).join('<span class="i3">·</span>');
}

/* ------------------------------------------------------------------ guided tour */
const TOUR = [
  ['time', () => { S.sel = []; S.pair = null; S.range = [2016, 2025]; drawOrb(); update(); }, () => `Each ring is one contest, 2016 in the centre. Each arc is a voting community. Between consecutive contests the communities agree with an ARI of only ${f(F.conAri, 2)}; two runs of the algorithm on the same contest agree at ${f(F.runAri, 2)}.`],
  ['time', () => pickCase(0), () => `Greece and Cyprus run side by side in ${F.grcy[0]} of ${F.grcy[1]} contests. Their community splits only in 2022–23.`],
  ['time', () => pickCase(1), () => `San Marino and Italy: apart most years, together in 2024–25, and in 2016 in just ${pct(F.smitCo[0][1])} of runs: that arc is hatched because the algorithm is unsure.`],
  ['chance', () => { S.sel = []; S.pair = null; S.view = 'escape'; drawAno(); update(); }, () => `Every tested pair at once. Right of the line: more top votes than popularity predicts. Most pairs sit low: chance explains them.`],
  ['chance', () => selectPair(D.pairIndex['ME>RS']), () => `Montenegro → Serbia sits far right (z = ${f(D.pairIndex['ME>RS'].z, 1)}) but low: 2 top votes in 3 finals happen by chance too often. Far out is not significant.`],
  ['chance', () => selectPair(D.pairIndex['GR>CY']), () => `Only ${D.meta.significant} pairs cross the dashed line. Greece never gave Cyprus 5 top votes in any of the 10,000 simulated contests; in reality it did.`],
  ['gravity', () => { S.sel = []; S.pair = null; update(); }, () => `Left: ${F.observedEdges} directed pairs exchanged at least one top vote. Big nodes are the countries popularity favours; Sweden receives the most.`],
  ['gravity', () => { S.sel = ['SE']; S.pair = null; update(); }, () => `Right: after accounting for popularity and testing, three edges remain. None of them goes to Sweden.`],
  ['findings', () => {}, () => `Strong connections are not necessarily alliances. Communities change between contests; only Greece ↔ Cyprus and San Marino → Italy stand out from popularity.`],
];
let tourI = 0, tourAuto = null;
function tourShow() {
  const [sec, act, txt] = TOUR[tourI];
  act(); $(sec).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('tStep').textContent = `Follow the evidence · step ${tourI + 1} of ${TOUR.length}`;
  $('tText').textContent = txt();
  $('tPrev').disabled = tourI === 0; $('tNext').textContent = tourI === TOUR.length - 1 ? 'Finish' : 'Next';
}
function tourStart() { tourI = 0; $('tour').style.display = 'block'; tourShow(); tourPlay(); }
function tourPlay() { clearInterval(tourAuto); tourAuto = setInterval(() => { if (tourI < TOUR.length - 1) { tourI++; tourShow(); } else tourPauseIt(); }, 7500); $('tPause').textContent = 'Pause'; }
function tourPauseIt() { clearInterval(tourAuto); tourAuto = null; $('tPause').textContent = 'Resume'; }
function tourExit() { clearInterval(tourAuto); tourAuto = null; stopG(); $('tour').style.display = 'none'; }

function setTheme(t) {
  theme = t; T = V23.THEMES[t];
  document.body.classList.toggle('dark', t === 'dark');
  $('themeBtn').setAttribute('aria-pressed', String(t === 'dark')); $('themeBtn').textContent = t === 'dark' ? 'Light theme' : 'Dark theme';
  $('posterImg').src = t === 'dark' ? 'poster_v23_dark_web.png' : 'poster_v23_web.png';
  keys(); orbKey(); cards(); drawOrb(); drawAno(); drawTwo(); drawHists(); pairDetail(D.pairIndex[S.pair || 'GR>CY']); update();
}
function drawHists() {
  const H = (k, cls) => { const p = D.pairIndex[k]; return `<div><b class="${cls}">${esc(name(p.f))} → ${esc(name(p.t))}</b>${V23.nullHist(D, p, { theme, w: 150, h: 56, fs: 9, compact: true })}${p.o} of ${p.n} · E ${f(p.mu, 2)}<br>p ${fmtP(p.p)} · q ${f(p.q, 3)}</div>`; };
  $('hists').innerHTML = H('GR>CY', 'gc') + H('CY>GR', 'gc') + H('SM>IT', 'si') + H('ME>RS', '');
}
function keys() {
  const ln = (col, w, op = 1) => `<svg width="38" height="10"><line x1="1" y1="5" x2="37" y2="5" stroke="${col}" stroke-width="${w}" stroke-opacity="${op}"/></svg>`;
  $('graKey2').innerHTML = [[ln(T.pos, 2.2, 0.85), '≥ 3 top votes'], [ln(T.pos, 0.9, 0.4), '2 top votes'], [ln(T.pos, 0.6, 0.25), '1 top vote'], [ln(T.sw, 1.6), 'into Sweden'], [ln(T.gc, 3), 'significant, Greece ⇄ Cyprus'], [ln(T.si, 3), 'significant, San Marino → Italy']].map(([a, b]) => `${a}<span>${b}</span>`).join('');
}

/* ------------------------------------------------------------------ boot */
load().then(data => {
  D = V23.prep(data); V2.prep(D); F = V23.facts(D);
  if (theme === 'dark') { document.body.classList.add('dark'); $('themeBtn').setAttribute('aria-pressed', 'true'); $('themeBtn').textContent = 'Light theme'; $('posterImg').src = 'poster_v23_dark_web.png'; }
  $('ans').innerHTML = `Rarely, and not for long. Blocs reshuffle from contest to contest; only <span class="gc">${D.meta.significant} of ${D.meta.tested.toLocaleString('en')}</span> directed voting relationships significantly exceed popularity-based expectations.`;
  $('l2').textContent = `Statistical Escape: all ${D.meta.tested.toLocaleString('en')} directed jury pairs with at least 3 shared finals, placed by how far their 10s and 12s depart from what popularity predicts (x) and how unlikely that is by chance (y).`;
  $('stat2').innerHTML = `3<span style="font-size:24px;color:var(--ink3)"> / ${D.meta.tested.toLocaleString('en')}</span>`;
  $('h3a').textContent = `· ${F.observedEdges} pairs with ≥ 1 top vote`;
  $('h3b').textContent = `· ${D.meta.significant} significant pairs`;
  keys(); drawHists();
  $('seNote').innerHTML = `<b class="sw">Sweden</b> keeps the same node size in both states, but its edges vanish: ${F.seIn.o} top votes against ${f(F.seIn.mu, 0)} expected under the popularity-only null model, and none of its ${F.seIn.n} incoming pairs is significant. Not significant ≠ no preference.`;
  initControls(); orbKey(); cards(); methods(); links();
  drawOrb(); drawAno(); drawTwo(); drawGra(); pairDetail(D.pairIndex['GR>CY']); update();
  orbEvents(); anoEvents(); graEvents();
  $('tourBtn').onclick = tourStart;
  $('tNext').onclick = () => { if (tourI < TOUR.length - 1) { tourI++; tourShow(); } else tourExit(); };
  $('tPrev').onclick = () => { if (tourI > 0) { tourI--; tourShow(); } };
  $('tPause').onclick = () => tourAuto ? tourPauseIt() : tourPlay();
  $('tExit').onclick = tourExit;
  addEventListener('keydown', e => { if (e.key === 'Escape') { tourExit(); hideTip(); } });
  document.title = 'The Gravity of Votes · Version 2.3';
}).catch(err => { $('loading').textContent = 'Could not load the data: ' + err.message; });
}
