{
const $ = id => document.getElementById(id);
const { esc, f } = V2;
const tip = $('tip');
let D, F;
const S = {
  sel: [], pair: null, hover: null, range: [2016, 2025],
  o: { bg: true, stab: true, ari: true },
  a: { sig: 'all', sign: 'all', zmin: 0, nmin: 3, src: '', dst: '', recip: false, eff: 'z', cmp: [] },
  g: { mode: 'observed', lam: 0, dir: 'both', pos: true, neg: true, wmin: 0.05, size: 'pop' },
};
const name = c => D.countries[c]?.name || c;
const pct = v => v === null || v === undefined ? '–' : Math.round(v * 100) + '%';
const fmtP = p => p < 0.001 ? p.toExponential(1) : p.toFixed(3);

/* ------------------------------------------------------------------ loading with progress */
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

/* ------------------------------------------------------------------ tooltip */
function showTip(html, ev) {
  tip.innerHTML = html; tip.style.display = 'block';
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = ev.clientX + 14, y = ev.clientY + 14;
  if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
  if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
const hideTip = () => { tip.style.display = 'none'; };

/* ------------------------------------------------------------------ zoom with readable labels */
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
  $('orbBox').innerHTML = V2.orbits(D, { size: 760, interactive: true, range: S.range, background: S.o.bg, stability: S.o.stab, ari: S.o.ari, id: 'i' });
  zoomable($('orbBox'), 'orb');
  hi();
}
function orbEvents() {
  const box = $('orbBox');
  box.addEventListener('pointerover', e => {
    const t = e.target, c = t.dataset?.c;
    if (c) { S.hover = c; hi(); showTip(countryTip(c), e); }
    else if (t.dataset?.com !== undefined) showTip(comTip(D.communities[+t.dataset.com]), e);
    else if (t.closest?.('.ari')) { const a = D.ariMap[+t.closest('.ari').dataset.a]; showTip(`<b>${a.a} → next contest</b><br>Adjusted Rand Index <span class="num">${f(a.ari, 3)}</span> on the ${a.n} countries in both contests.<br><span class="mute">1 = identical communities, 0 = no more alike than chance. For comparison, two Louvain runs on the same contest agree at ${f(F.runAri, 2)} on average.</span>`, e); }
  });
  box.addEventListener('pointermove', e => { if (tip.style.display === 'block') showTip(tip.innerHTML, e); });
  box.addEventListener('pointerout', e => { if (e.target.dataset?.c) { S.hover = null; hi(); } hideTip(); });
  box.addEventListener('click', e => { const c = e.target.dataset?.c; if (c) toggleSel(c); });
}
function countryTip(c) {
  const C = D.countries[c];
  const rows = D.years.map(y => {
    const com = D.memberOf[y + c];
    if (!com) return `<tr><td>${y}</td><td colspan="2" class="mute">did not take part</td></tr>`;
    const mates = com.members.filter(m => m !== c).map(m => D.layout.angle[y][m] !== undefined ? m : '').join(' ');
    const ms = com.members.length > 1 ? com.members.filter(m => m !== c).reduce((s, m) => s + V2.co(D, y, c, m), 0) / (com.members.length - 1) : 1;
    return `<tr><td>${y}</td><td class="num">${pct(ms)}</td><td class="mute" style="font-size:11px">${esc(mates)}</td></tr>`;
  }).join('');
  return `<b>${esc(C.name)}</b><br><span class="mute">PageRank (2016–2025) ${C.pr ? f(C.pr, 4) : '–'} · expected 10s and 12s received ${f(C.pop, 1)}</span>
  <table style="font-size:12px;margin-top:4px">${rows}</table><span class="mute" style="font-size:11px">% = mean share of 100 runs in which it lands with its community partners</span>`;
}
function comTip(c) {
  return `<b>${c.year}: community of ${c.size}</b><br>${c.members.map(name).map(esc).join(', ')}<br>
  Stability <span class="num">${pct(c.stability)}</span> (${V2.stabClass(c.stability ?? 1)}) · pairs range <span class="num">${pct(c.min_pair)}–${pct(c.max_pair)}</span><br>
  <span class="mute">Stability = mean, over every two members, of the share of 100 Louvain runs that put them together. It measures how sure the algorithm is, not how strong an alliance is.</span>`;
}

/* ------------------------------------------------------------------ Graph 02 */
const effect = p => S.a.eff === 'rate' ? (p.o - p.mu) / p.n : p.z;
function aFilter(p) {
  const A = S.a, e = effect(p);
  if (A.sig === 'sig' && !p.sig) return false;
  if (A.sign === 'pos' && !(e > 0)) return false;
  if (A.sign === 'neg' && !(e < 0)) return false;
  if (Math.abs(p.z) < A.zmin) return false;
  if (p.n < A.nmin) return false;
  if (A.src && p.f !== A.src) return false;
  if (A.dst && p.t !== A.dst) return false;
  if (A.recip) { const r = D.pairIndex[p.t + '>' + p.f]; if (!(p.sig && r && r.sig)) return false; }
  return true;
}
function drawAno() {
  const labels = F.sig.map(p => ({ p: p.f + '>' + p.t, text: `${name(p.f)} → ${name(p.t)}`, dx: 14, dy: p.f === 'CY' ? 12 : -8 }));
  labels.push({ p: 'ME>RS', text: 'Montenegro → Serbia: not significant', dx: 12, dy: 10 });
  $('anoBox').innerHTML = V2.anomaly(D, { size: 600, filter: aFilter, effect: S.a.eff, labels, regionPad: 40, fsSrc: 8, fsLab: 10 });
  zoomable($('anoBox'), 'ano');
  hi();
}
function pairTip(p) {
  return `<b>${esc(name(p.f))} → ${esc(name(p.t))}</b><br>10s and 12s: <span class="num">${p.o}</span> of ${p.n} finals · expected <span class="num">${f(p.mu, 2)}</span><br>z = <span class="num">${p.z === null ? 'undefined (σ = 0)' : f(p.z, 2)}</span> · p = <span class="num">${fmtP(p.p)}</span> · FDR q = <span class="num">${f(p.q, 3)}</span><br>${p.sig ? '<b>Significant after FDR (5%)</b>' : '<span class="mute">Not distinguishable from the popularity null model under the current analysis.</span>'}`;
}
function pairDetail(p) {
  const rev = D.pairIndex[p.t + '>' + p.f];
  $('pairBox').innerHTML = `<b>${esc(name(p.f))} → ${esc(name(p.t))}</b>
  <table><tr><td>Shared finals (eligible chances)</td><td>${p.n}</td></tr><tr><td>Observed 10s and 12s, O</td><td>${p.o}</td></tr>
  <tr><td>Expected under popularity, μ</td><td>${f(p.mu, 3)}</td></tr><tr><td>Simulated SD, σ</td><td>${f(p.sd, 3)}</td></tr>
  <tr><td>Standardised deviation z = (O − μ)/σ</td><td>${p.z === null ? 'σ = 0' : f(p.z, 2)}</td></tr><tr><td>Empirical p (10,000 runs)</td><td>${fmtP(p.p)}</td></tr>
  <tr><td>Benjamini–Hochberg q</td><td>${f(p.q, 3)}</td></tr><tr><td>Classification</td><td>${p.sig ? 'significant' : 'not significant'}</td></tr>
  ${rev ? `<tr><td>Reverse, ${esc(p.t)} → ${esc(p.f)}</td><td>${rev.o}/${rev.n}, q ${f(rev.q, 2)}</td></tr>` : ''}</table>
  <div style="margin-top:8px">${V2.nullHist(p, { w: 320, h: 130 })}</div>
  <p class="small" style="margin:6px 0 0">Bars: how often each count came up in the 10,000 simulated contests where juries vote by popularity only. The z-score places the pair on the map; significance comes from p and the FDR correction, which do not assume a normal shape.</p>`;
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
    const p = D.pairIndex[k];
    if (e.shiftKey) { if (!S.a.cmp.includes(k)) S.a.cmp.push(k); drawCmpPairs(); return; }
    selectPair(p);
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
function gFilter(p, w) {
  const G = S.g;
  if (!G.pos && w > 0) return false;
  if (!G.neg && w < 0) return false;
  if (Math.abs(w) < G.wmin) return false;
  return true;
}
function drawGra() {
  const mode = S.g.mode === 'blend' ? 'residual' : S.g.mode;
  $('graBox').innerHTML = V2.gravity(D, { w: 760, h: 600, mode, lambda: S.g.lam, filter: gFilter, size: S.g.size, rmax: 14, fsNode: 9, wscale: 0.9, id: 'i', minw: S.g.wmin, arrow: 3.5 });
  zoomable($('graBox'), 'gra');
  document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === S.g.mode)));
  $('lam').value = S.g.lam; $('lamv').textContent = f(S.g.lam, 2);
  $('gSize').setAttribute('aria-pressed', String(S.g.size === 'pr'));
  $('graKey').innerHTML = graKey();
  hi();
}
function graKey() {
  const ln = (col, dash, w = 2) => `<svg width="42" height="12"><line x1="2" y1="6" x2="40" y2="6" stroke="${col}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ''}/></svg>`;
  const m = S.g.mode;
  const rows = [];
  if (m === 'observed') rows.push([ln('#C9C2B4'), 'Observed: width = number of 10s and 12s given, 2016–2025']);
  if (m === 'expected') rows.push([ln('#D6AD68', '3 2'), 'Expected under the popularity null model (simulated, not votes)']);
  if (m === 'residual') rows.push([ln('#E8E1D3'), 'More than popularity predicts (O − λE > 0)'], [ln('#6f8fb8', '2.5 2'), 'Less than popularity predicts']);
  if (m === 'sig') rows.push([ln('#F06A9B', '', 3), 'The 3 pairs significant after Benjamini–Hochberg FDR 5%; all other countries stay as anchors']);
  rows.push([`<svg width="42" height="22"><circle cx="11" cy="11" r="4" fill="#657487"/><circle cx="30" cy="11" r="9" fill="#657487"/></svg>`, S.g.size === 'pr' ? 'Node area: PageRank of the 2016–2025 jury network (structural centrality, not popularity)' : 'Node area: popularity = 10s and 12s a country should receive under the null model']);
  return rows.map(([a, b]) => `${a}<span>${b}</span>`).join('') + `<span></span><span class="small">Pairs with at least 3 shared finals; statistics are for the full period 2016–2025.</span>`;
}
function graEvents() {
  const box = $('graBox');
  box.addEventListener('pointerover', e => {
    const k = e.target.dataset?.p, c = e.target.dataset?.c;
    if (k) { const p = D.pairIndex[k]; S.hover = [p.f, p.t]; hi(); showTip(pairTip(p) + `<br><span class="mute">Residual O − E = ${f(p.o - p.mu, 2)}</span>`, e); }
    else if (c) { S.hover = c; hi(); const C = D.countries[c]; showTip(`<b>${esc(C.name)}</b><br>Expected 10s and 12s received (popularity): <span class="num">${f(C.pop, 1)}</span><br>Observed: <span class="num">${D.pairs.filter(p => p.t === c).reduce((s, p) => s + p.o, 0)}</span><br>PageRank: <span class="num">${C.pr ? f(C.pr, 4) : '–'}</span>`, e); }
  });
  box.addEventListener('pointermove', e => { if (tip.style.display === 'block') showTip(tip.innerHTML, e); });
  box.addEventListener('pointerout', () => { S.hover = null; hi(); hideTip(); });
  box.addEventListener('click', e => {
    const k = e.target.dataset?.p, c = e.target.dataset?.c;
    if (k) selectPair(D.pairIndex[k]); else if (c) toggleSel(c);
  });
}

/* ------------------------------------------------------------------ shared highlighting */
function hi() {
  if (!D) return;
  const set = new Set([...(S.sel || []), ...(Array.isArray(S.hover) ? S.hover : S.hover ? [S.hover] : [])]);
  const on = set.size > 0;
  for (const id of ['orbBox', 'anoBox', 'graBox']) {
    const svg = $(id).querySelector('svg'); if (!svg) continue;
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
function update() { selBar(); cmpPanel(); hi(); }
function selBar() {
  $('selChips').innerHTML = S.sel.length ? S.sel.map(c => `<span class="chip" style="border-color:${V2.CASE[c] ? V2.CASE_COL[V2.CASE[c]] : '#354354'}">${esc(name(c))}</span>`).join('') : '<span class="mute">none: hover or click a country, a pair or a case below</span>';
  let t = '';
  if (S.sel.length === 2) {
    const [a, b] = S.sel;
    t = [a + '>' + b, b + '>' + a].map(k => { const p = D.pairIndex[k]; return p ? `${esc(k.replace('>', ' → '))}: ${p.o}/${p.n}, expected ${f(p.mu, 2)}, ${p.sig ? '<b>significant</b>' : 'not significant'}` : `${esc(k.replace('>', ' → '))}: fewer than 3 shared finals`; }).join(' · ');
  }
  $('selPair').innerHTML = t;
}
function cmpPanel() {
  const b = $('cmp');
  if (S.sel.length !== 2) { b.innerHTML = `<b>Compare two countries</b><p class="small" style="margin:4px 0 0">Select two countries to see, for every contest, the share of the 100 Louvain runs that put them in the same community.</p>`; return; }
  const [x, y] = S.sel;
  const rows = D.years.map(yr => {
    const v = V2.co(D, yr, x, y), same = V2.sameCom(D, yr, x, y);
    return `<div class="cobar"><span>${yr}</span><span class="bar"><i style="width:${v === null ? 0 : v * 100}%"></i></span><span>${v === null ? 'absent' : pct(v)}</span><span title="same community in the reported partition">${same === null ? '' : same ? '●' : '○'}</span></div>`;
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
  const tg = (id, key) => { $(id).onclick = () => { S.o[key] = !S.o[key]; $(id).setAttribute('aria-pressed', String(S.o[key])); drawOrb(); }; };
  tg('tBg', 'bg'); tg('tStab', 'stab'); tg('tAri', 'ari');
  $('oReset').onclick = () => { stop(); S.range = [2016, 2025]; $('y0').value = 2016; $('y1').value = 2025; S.o = { bg: true, stab: true, ari: true }; ['tBg', 'tStab', 'tAri'].forEach(i => $(i).setAttribute('aria-pressed', 'true')); S.sel = []; S.pair = null; drawOrb(); resetZoom('orb'); update(); };
  const codes = Object.keys(D.countries).sort((a, b) => name(a).localeCompare(name(b)));
  $('countryList').innerHTML = codes.map(c => `<option value="${esc(name(c))}">`).join('');
  $('search').addEventListener('change', () => { const v = $('search').value.trim().toLowerCase(); const c = codes.find(k => name(k).toLowerCase() === v || k.toLowerCase() === v); if (c && !S.sel.includes(c)) toggleSel(c); $('search').value = ''; });

  const srcs = [...new Set(D.pairs.map(p => p.f))].sort((a, b) => name(a).localeCompare(name(b)));
  const dsts = [...new Set(D.pairs.map(p => p.t))].sort((a, b) => name(a).localeCompare(name(b)));
  $('aSrc').innerHTML = '<option value="">any country</option>' + srcs.map(c => `<option value="${c}">${esc(name(c))}</option>`).join('');
  $('aDst').innerHTML = '<option value="">any country</option>' + dsts.map(c => `<option value="${c}">${esc(name(c))}</option>`).join('');
  const aset = () => { Object.assign(S.a, { src: $('aSrc').value, dst: $('aDst').value, sig: $('aSig').value, sign: $('aSign').value, zmin: +$('aZ').value, nmin: +$('aN').value }); $('aZv').textContent = S.a.zmin; $('aNv').textContent = S.a.nmin; drawAno(); };
  ['aSrc', 'aDst', 'aSig', 'aSign'].forEach(i => $(i).onchange = aset);
  ['aZ', 'aN'].forEach(i => $(i).oninput = aset);
  $('aRecip').onclick = () => { S.a.recip = !S.a.recip; $('aRecip').setAttribute('aria-pressed', String(S.a.recip)); drawAno(); };
  $('aEff').onclick = () => { S.a.eff = S.a.eff === 'z' ? 'rate' : 'z'; $('aEff').setAttribute('aria-pressed', String(S.a.eff === 'rate')); $('aNote').textContent = S.a.eff === 'rate' ? 'Radius now: excess rate (O − μ)/n, extra 10s and 12s per shared final; rings at 0.1, 0.2, 0.4, 0.6. Significance unchanged.' : 'Filters only change what you see. Significance is the reported result: Monte Carlo p-values, Benjamini–Hochberg FDR 5% over all 1,453 pairs.'; drawAno(); };
  $('aReset').onclick = () => { Object.assign(S.a, { sig: 'all', sign: 'all', zmin: 0, nmin: 3, src: '', dst: '', recip: false, eff: 'z', cmp: [] }); ['aSrc', 'aDst'].forEach(i => $(i).value = ''); $('aSig').value = 'all'; $('aSign').value = 'all'; $('aZ').value = 0; $('aN').value = 3; $('aZv').textContent = 0; $('aNv').textContent = 3; $('aRecip').setAttribute('aria-pressed', 'false'); $('aEff').setAttribute('aria-pressed', 'false'); drawCmpPairs(); drawAno(); resetZoom('ano'); };

  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { stopG(); S.g.mode = b.dataset.m; S.g.lam = b.dataset.m === 'residual' ? 1 : 0; drawGra(); });
  $('lam').oninput = () => { stopG(); S.g.lam = +$('lam').value; S.g.mode = S.g.lam === 0 ? 'observed' : 'blend'; drawGra(); };
  $('gDir').onchange = () => { S.g.dir = $('gDir').value; hi(); };
  $('gPos').onclick = () => { S.g.pos = !S.g.pos; $('gPos').setAttribute('aria-pressed', String(S.g.pos)); drawGra(); };
  $('gNeg').onclick = () => { S.g.neg = !S.g.neg; $('gNeg').setAttribute('aria-pressed', String(S.g.neg)); drawGra(); };
  $('gMin').oninput = () => { S.g.wmin = +$('gMin').value; $('gMinv').textContent = f(S.g.wmin, 2); drawGra(); };
  $('gSize').onclick = () => { S.g.size = S.g.size === 'pop' ? 'pr' : 'pop'; drawGra(); };
  $('gPlay').onclick = () => playG();
  $('gReset').onclick = () => { stopG(); Object.assign(S.g, { mode: 'observed', lam: 0, dir: 'both', pos: true, neg: true, wmin: 0.05, size: 'pop' }); $('gDir').value = 'both'; $('gMin').value = 0.05; $('gMinv').textContent = '0.05'; $('gPos').setAttribute('aria-pressed', 'true'); $('gNeg').setAttribute('aria-pressed', 'true'); drawGra(); resetZoom('gra'); };
  $('selClear').onclick = () => { S.sel = []; S.pair = null; update(); };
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
  const sw = (op, hatch) => `<svg width="42" height="14"><rect x="1" y="2" width="40" height="10" fill="#A8B5C5" fill-opacity="${op}" stroke="#A8B5C5" stroke-opacity=".25" stroke-width=".5"/>${hatch ? '<g stroke="#A8B5C5" stroke-opacity=".55" stroke-width=".8">' + [4, 10, 16, 22, 28, 34].map(x => `<line x1="${x}" y1="12" x2="${x + 8}" y2="2"/>`).join('') + '</g>' : ''}</svg>`;
  const ln = (col, dash) => `<svg width="42" height="12"><line x1="2" y1="6" x2="40" y2="6" stroke="${col}" stroke-width="2.2" ${dash ? `stroke-dasharray="${dash}"` : ''}/></svg>`;
  $('orbKey').innerHTML = [
    [sw(0.57), 'Stable community: members together in ≥ 80% of 100 runs'], [sw(0.33), 'Medium: 50–80%'], [sw(0.12, 1), 'Unstable: below 50% (hatched)'],
    [ln('#F06A9B'), 'Greece and Cyprus'], [ln('#55D6D9'), 'San Marino and Italy'], [ln('#A99BC9', '5 3'), 'Germany and Belgium'], [ln('#D6AD68', '1.5 2.5'), 'Sweden'],
    [`<span class="num" style="color:#D6AD68;font-size:12px">0.14</span>`, 'Between rings: ARI with the previous contest (1 = same communities)'],
  ].map(([a, b]) => `${a}<span>${b}</span>`).join('');
}
const CASES = [
  { sel: ['GR', 'CY'], pair: 'GR>CY', col: 'gc', tag: 'Beyond chance, both ways', h: 'Greece and Cyprus' },
  { sel: ['SM', 'IT'], pair: 'SM>IT', col: 'si', tag: 'Beyond chance, one way', h: 'San Marino and Italy' },
  { sel: ['DE', 'BE'], col: 'db', tag: 'Same community, no exceptional votes', h: 'Germany and Belgium' },
  { sel: ['SE'], col: 'sw', tag: 'Popular, not exceptional', h: 'Sweden' },
];
function cards() {
  const g = D.pairIndex['GR>CY'], c = D.pairIndex['CY>GR'], s = D.pairIndex['SM>IT'], r = D.pairIndex['IT>SM'];
  const txt = [
    `Same community in ${F.grcy[0]} of ${F.grcy[1]} contests, but not in 2022–23 (together in ${pct(F.grcyCo[5][1])} and ${pct(F.grcyCo[6][1])} of runs). Each gave the other a 10 or 12 in ${g.o} of ${g.n} and ${c.o} of ${c.n} finals; popularity predicts ${f(g.mu, 2)} and ${f(c.mu, 2)}. Both significant (q = ${f(g.q, 3)}).`,
    `San Marino gave Italy a 10 or 12 in ${s.o} of ${s.n} finals (expected ${f(s.mu, 2)}, significant). ${r ? `Italy → San Marino: ${r.o} of ${r.n}, not significant.` : 'Italy → San Marino has fewer than 3 shared finals, so it was not tested.'} Same community only in 2016 (in ${pct(F.smitCo[0][1])} of runs), 2024 and 2025.`,
    `Same community in ${F.debe[0]} of ${F.debe[1]} contests, yet ${F.debeTop} top points either way. A shared community comes from many medium scores to the same countries, not from votes for each other.`,
    `Juries gave Sweden ${F.seIn.o} 10s and 12s; popularity alone predicts ${f(F.seIn.mu, 0)}. Yet none of the ${F.seIn.n} pairs into Sweden is significant on its own: each is not distinguishable from the popularity null model under the current analysis.`,
  ];
  $('cards').innerHTML = CASES.map((k, i) => `<button type="button" class="card" data-i="${i}" style="border-top:3px solid ${V2.CASE_COL[k.col]}"><span class="tag">${k.tag}</span><h3 style="color:${V2.CASE_COL[k.col]}">${k.h}</h3>${esc(txt[i])}</button>`).join('');
  $('cards').onclick = e => { const b = e.target.closest('.card'); if (!b) return; pickCase(+b.dataset.i); $('time').scrollIntoView({ behavior: 'smooth' }); };
}
function pickCase(i) {
  const k = CASES[i];
  S.sel = [...k.sel]; S.pair = k.pair || null; S.hover = null;
  if (k.pair) pairDetail(D.pairIndex[k.pair]);
  if (k.sel.length === 1) { S.a.dst = k.sel[0]; $('aDst').value = k.sel[0]; drawAno(); }
  update();
}
function methods() {
  const M = D.meta, L = D.layout;
  const opt = L.metrics.find(m => m.layout === L.chosen), rnd = L.metrics.find(m => m.layout.startsWith('Random (mean'));
  const v1c = L.metrics.find(m => m.layout.startsWith('Version 1'));
  $('methodsText').innerHTML = `
  <h3>Data</h3><p>Jury votes of the nine Grand Finals 2016–2025 (no contest in 2020); ${M.votes.toLocaleString('en')} votes after removing 172 results of juries replaced by substitutes (Belarus 2019; six juries in 2022). A <i>top vote</i> is a 10 or a 12, as in Version 1.</p>
  <h3>Yearly communities</h3><p>For each contest an undirected graph: edge weight = points/12, summed over both directions. Louvain (Blondel et al. 2008) with 20 seeds; the partition with the highest modularity is the one reported and drawn. To show uncertainty, Louvain is run again with ${M.runs} seeds on the same graph:</p>
  <span class="eq">P_ij(t) = (1/R) Σ_r 1[c_i(t,r) = c_j(t,r)],  R = ${M.runs}</span>
  <p>Community stability = mean P_ij over all pairs of its members (shown as sector opacity; hatched below 50%). Mean over the ${F.nCom} communities: ${pct(F.meanStab)} (range ${pct(F.minStab)}–${pct(F.maxStab)}). It measures how sure the algorithm is, not how strong an alliance is.</p>
  <h3>ARI</h3><p>Adjusted Rand Index between consecutive contests, on the countries in both (from the notebook): mean ${f(F.conAri, 2)}. Two runs on the same contest: mean ${f(F.runAri, 2)}. So yearly change is far larger than algorithm noise. This is a comparison, not a significance test of change.</p>
  <h3>Popularity null model</h3><p>Each final is replayed ${M.sims.toLocaleString('en')} times (seed ${M.seed}). Every jury gives its two top votes, without replacement, to finalists other than itself, with probability proportional to each finalist's total points that year + 1. For each directed pair: O (observed top votes), μ and σ (mean and SD over the simulations), empirical p = (#{sim ≥ O} + 1)/(${M.sims.toLocaleString('en')} + 1). ${M.tested.toLocaleString('en')} pairs with ≥ ${M.min_opps} shared finals; Benjamini–Hochberg FDR ${M.fdr * 100}% (Benjamini &amp; Hochberg 1995): ${M.significant} significant. The full simulated distributions shown here come from re-running exactly this model; they reproduce the notebook's μ, σ and p.</p>
  <span class="eq">z_ij = (O_ij − μ_ij) / σ_ij   (no pair has σ = 0)</span>
  <p>z places a pair on the map; it is not the test. Montenegro → Serbia has z = ${f(D.pairIndex['ME>RS'].z, 1)} from 2 top votes in 3 finals, yet q = ${f(D.pairIndex['ME>RS'].q, 2)}.</p>
  <h3>Beyond the Gravity layout</h3><p>Radius = √(|z|/8), so the dense centre opens up and the scale is labelled. Angle = voting country, grouped by region (West, Nordic, Baltic, East, Balkan, Mediterranean, Caucasus, other) and alphabetical inside a region; each sector's width is proportional to its number of tested pairs; inside a sector, recipients follow the same order. Filled dots: more top votes than expected; open blue rings: fewer. White ring: significant after FDR. No circular threshold is drawn, because the FDR cut-off is not a fixed z.</p>
  <h3>Gravity Filter</h3><p>Observed weight O_ij, expected weight E_ij = μ_ij, residual R_ij = O_ij − E_ij, all in top votes over 2016–2025. The slider shows W(λ) = O − λE. Node positions: one Kamada–Kawai stress layout of the observed network (both directions summed; an edge with w top votes has length 1/w, so pairs that exchange many top votes sit close; each node's distance from the centre is then square-rooted to spread the dense core), used for every view so only the edges change. Node area ∝ Σ_i μ_ij, the top votes a country should receive from popularity alone; PageRank (from the notebook, 2016–2025) is an optional, separate encoding of centrality.</p>
  <h3>Alliance Orbits layout</h3><p>Radius = calendar year (2020 left empty). Each country takes one slot, so a community's angle is proportional to its size; a 22° wedge at the top holds the labels. Lines always turn the shorter way round, with the same easing for all lines, so crossings can be counted exactly. The layout chooses the cyclic order of communities and the order inside each, never the membership, to minimise</p>
  <span class="eq">J = C/C₀ + D/D₀ + 0.5·S/S₀ + 0.5·B/B₀</span>
  <p>C crossings, D circular displacement, S order flips inside a community, B bends; each divided by its mean over 200 random layouts. Optimiser: circular barycentric sweeps (forward and backward), then hill climbing on four moves (swap neighbouring communities, rotate a ring, reverse a community, swap neighbours inside a community). Simulated annealing from that result (20,000 steps, seed 42) found nothing better, so it is not used. Result: ${opt.crossings} crossings against ${Math.round(rnd.crossings)} for random layouts and ${v1c.crossings} for the Version 1 order drawn on the circle; the Version 1 storyline itself has ${L.v1_linear_crossings}.</p>
  <h3>What is new</h3><p>Established: Louvain, ARI, Monte Carlo null models, FDR, force-directed layout, storyline crossing reduction by sweeps (Tanahashi &amp; Ma 2012). Adapted here: the storyline sweep to a circle, with an exact cyclic crossing count and a free rotation per ring. New combination: per-community uncertainty from repeated runs drawn in the layout itself, and three views that share one selection and one null model. We did not run a systematic literature search, so we do not claim the radial layout is new in itself.</p>
  <h3>Limitations</h3><p>Three to nine finals per pair is little data: a pair that is not significant may still be a real preference. The null model knows only popularity, not song quality or diaspora. Communities depend on Louvain's resolution. Edition filters in Alliance Orbits do not change the statistics of the other two views, which are always for 2016–2025.</p>`;
  const cols = ['crossings', 'mean_disp_deg', 'trajectory_length', 'order_stability', 'label_overlaps', 'J', 'runtime_s'];
  const head = ['Layout', 'Crossings', 'Mean turn (°)', 'Line length', 'Order kept', 'Label overlaps', 'J', 'Time (s)'];
  const rows = L.metrics.filter(m => m.layout !== 'Random (sd)');
  const sd = L.metrics.find(m => m.layout === 'Random (sd)');
  $('metrics').innerHTML = `<thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(m => `<tr class="${m.layout === L.chosen ? 'best' : ''}"><td>${esc(m.layout)}${m.layout === L.chosen ? ' (used)' : ''}</td>${cols.map(c => `<td class="num">${c === 'crossings' ? Math.round(m[c]) + (m.layout.startsWith('Random') ? ' ± ' + Math.round(sd[c]) : '') : c === 'order_stability' ? pct(m[c]) : c === 'label_overlaps' ? Math.round(m[c]) : f(m[c], c === 'J' ? 3 : c === 'runtime_s' ? 2 : 1)}</td>`).join('')}</tr>`).join('')}
  <tr><td>Version 1 storyline (straight, for reference)</td><td class="num">${L.v1_linear_crossings}</td><td colspan="6" class="mute" style="text-align:left">different geometry: only crossings are comparable</td></tr></tbody>`;
  $('v1v2').innerHTML = `<thead><tr><th>Question</th><th>Version 1</th><th>Version 2</th></tr></thead><tbody>
  <tr><td>Time</td><td style="text-align:left;white-space:normal">Straight storyline, sweep layout (${L.v1_linear_crossings} crossings)</td><td style="text-align:left;white-space:normal">Radial orbits, optimised for the circle (${opt.crossings} crossings), uncertainty as opacity and hatching, ARI between rings</td></tr>
  <tr><td>Chance</td><td style="text-align:left;white-space:normal">Five selected pairs, observed vs expected bars</td><td style="text-align:left;white-space:normal">All ${M.tested.toLocaleString('en')} tested pairs at once, with the full simulated distribution of any pair</td></tr>
  <tr><td>Popularity</td><td style="text-align:left;white-space:normal">Map of strong pairs in two periods</td><td style="text-align:left;white-space:normal">One network in four states (observed, expected, residual, significant) on fixed coordinates</td></tr></tbody>`;
}

/* ------------------------------------------------------------------ guided tour */
const TOUR = [
  ['time', () => { S.sel = []; S.pair = null; S.range = [2016, 2025]; drawOrb(); update(); }, () => `Every ring is a contest, every arc a community. Between consecutive contests the communities agree with an ARI of only ${f(F.conAri, 2)} on average; two runs of the algorithm on the same contest agree at ${f(F.runAri, 2)}.`],
  ['time', () => pickCase(0), () => `Greece and Cyprus run side by side in ${F.grcy[0]} of ${F.grcy[1]} contests. Their community splits only in 2022–23.`],
  ['time', () => pickCase(1), () => `Compare San Marino and Italy: in different communities most years, together only in 2024–25 (and in 2016 in just ${pct(F.smitCo[0][1])} of runs).`],
  ['chance', () => { S.sel = []; S.pair = null; update(); }, () => `Now every tested pair at once. Most sit near the centre: popularity explains them. Open rings got fewer top votes than expected.`],
  ['chance', () => { $('aSig').value = 'all'; S.a.sig = 'all'; drawAno(); selectPair(D.pairIndex['GR>CY']); }, () => `Only ${D.meta.significant} pairs survive the FDR correction: Greece ↔ Cyprus and San Marino → Italy. Greece never gave Cyprus 5 top votes in any of the 10,000 simulated contests.`],
  ['gravity', () => { S.sel = []; S.pair = null; update(); stopG(); S.g.mode = 'observed'; S.g.lam = 0; drawGra(); }, () => `The observed network: ${F.observedEdges} directed pairs exchanged at least one top vote. Big nodes are the countries popularity favours.`],
  ['gravity', () => { stopG(); let t0 = performance.now(); const go = n => { const u = Math.min((n - t0) / 2600, 1); S.g.mode = 'blend'; S.g.lam = u; drawGra(); if (u < 1) gTimer = requestAnimationFrame(go); }; gTimer = requestAnimationFrame(go); }, () => `Subtract what popularity predicts: λ goes from 0 to 1. Most heavy edges toward popular countries fade.`],
  ['gravity', () => { stopG(); S.g.mode = 'sig'; drawGra(); }, () => `Keep only what passes the significance test: three edges remain among the same nodes.`],
  ['findings', () => { stopG(); }, () => `Strong connections are not necessarily alliances. Communities reshuffle every year, and only Greece ↔ Cyprus and San Marino → Italy stand out from popularity.`],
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
function tourPlay() { clearInterval(tourAuto); tourAuto = setInterval(() => { if (tourI < TOUR.length - 1) { tourI++; tourShow(); } else tourPauseIt(); }, 7000); $('tPause').textContent = 'Pause'; }
function tourPauseIt() { clearInterval(tourAuto); tourAuto = null; $('tPause').textContent = 'Resume'; }
function tourExit() { clearInterval(tourAuto); tourAuto = null; stopG(); $('tour').style.display = 'none'; }

/* ------------------------------------------------------------------ boot */
load().then(data => {
  D = V2.prep(data); F = V2.facts(D);
  $('finding').textContent = `Yearly voting communities reshuffle almost completely (ARI ${f(F.conAri, 2)} between consecutive contests), and of ${D.meta.tested.toLocaleString('en')} jury pairs only ${D.meta.significant} give top points far beyond what popularity predicts: Greece ↔ Cyprus and San Marino → Italy.`;
  $('nTested').textContent = D.meta.tested.toLocaleString('en');
  initControls(); orbKey(); cards(); methods();
  drawOrb(); drawAno(); drawGra(); update();
  orbEvents(); anoEvents(); graEvents();
  $('tourBtn').onclick = tourStart;
  $('tNext').onclick = () => { if (tourI < TOUR.length - 1) { tourI++; tourShow(); } else tourExit(); };
  $('tPrev').onclick = () => { if (tourI > 0) { tourI--; tourShow(); } };
  $('tPause').onclick = () => tourAuto ? tourPauseIt() : tourPlay();
  $('tExit').onclick = tourExit;
  addEventListener('keydown', e => { if (e.key === 'Escape') { tourExit(); hideTip(); } });
}).catch(err => { $('loading').textContent = 'Could not load the data: ' + err.message; });
}
