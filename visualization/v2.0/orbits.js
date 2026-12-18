/* Shared drawing code for the Version 2 site and poster: one set of definitions, one data file.
   Every function returns an SVG string; interaction is added by app.js through data attributes. */
const V2 = (() => {
  const TAU = Math.PI * 2;
  const CASE = { GR: 'gc', CY: 'gc', SM: 'si', IT: 'si', DE: 'db', BE: 'db', SE: 'sw' };
  const CASE_COL = { gc: '#F06A9B', si: '#55D6D9', db: '#A99BC9', sw: '#D6AD68' };
  const CASE_DASH = { gc: '', si: '', db: '5 3', sw: '1.5 2.5' };
  const REGION = {};
  const RG = { West: 'GB IE FR BE NL LU DE AT CH', Nordic: 'SE NO DK FI IS', Baltic: 'EE LV LT',
    East: 'UA PL CZ SK HU BY RU', Balkan: 'RS HR SI BA ME MK AL BG RO MD', Med: 'IT SM ES PT MT GR CY',
    Caucasus: 'GE AM AZ', Other: 'IL AU' };
  for (const [r, cs] of Object.entries(RG)) for (const c of cs.split(' ')) REGION[c] = r;
  const REGIONS = Object.keys(RG);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const f = (v, d = 1) => (+v).toFixed(d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const smooth = u => u * u * (3 - 2 * u);
  const pt = (cx, cy, r, th) => [cx + r * Math.sin(th), cy - r * Math.cos(th)];

  /* ---------------------------------------------------------------- data helpers */
  function prep(D) {
    if (D._ready) return D;
    D.years = D.meta.years;
    D.pairIndex = {};
    D.pairs.forEach(p => { D.pairIndex[p.f + '>' + p.t] = p; });
    D.comByYear = {};
    D.communities.forEach((c, i) => { c.id = i; (D.comByYear[c.year] ||= []).push(c); });
    D.memberOf = {};
    D.communities.forEach(c => c.members.forEach(m => { D.memberOf[c.year + m] = c; }));
    D.step = {};
    const W = D.layout.wedge_deg * Math.PI / 180, g = D.layout.gap_slots;
    for (const y of D.years) {
      const cs = D.comByYear[y], n = cs.reduce((s, c) => s + c.size, 0);
      D.step[y] = (TAU - W) / (n + g * (cs.length - 1));
    }
    D.ariMap = {};
    D.ari.forEach(a => { D.ariMap[a.a] = a; });
    D._ready = true;
    return D;
  }
  const co = (D, y, a, b) => { const k = a < b ? a + b : b + a; const ang = D.layout.angle[y];
    return ang[a] === undefined || ang[b] === undefined ? null : (D.co[y][k] || 0); };
  const sameCom = (D, y, a, b) => { const A = D.memberOf[y + a], B = D.memberOf[y + b]; return A && B ? A === B : null; };
  const stabT = s => clamp((s - 0.35) / 0.6, 0, 1);
  const stabClass = s => s >= 0.8 ? 'high' : s >= 0.5 ? 'mid' : 'low';

  /* ---------------------------------------------------------------- Graph 01: Alliance Orbits */
  function orbits(D, o = {}) {
    prep(D);
    const S = o.size || 700, cx = S / 2, cy = S / 2, R = S * (o.rfrac || 0.395);
    const r0 = D.layout.r0, Y = D.years;
    const rad = y => R * (r0 + (1 - r0) * (y - 2016) / 9);
    const band = R * (1 - r0) / 9 * 0.30;
    const W = D.layout.wedge_deg * Math.PI / 180;
    const ang = D.layout.angle;
    const range = o.range || [2016, 2025];
    const inR = y => y >= range[0] && y <= range[1];
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" class="orb" role="img" aria-label="${esc(o.aria || 'Alliance Orbits')}">`;
    s += `<defs><pattern id="hatch${o.id || ''}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="#A8B5C5" stroke-width="0.8" stroke-opacity="0.55"/></pattern></defs>`;
    s += `<g class="zoomable">`;
    // rings
    for (const y of Y) s += `<circle cx="${cx}" cy="${cy}" r="${f(rad(y))}" fill="none" stroke="#354354" stroke-width="0.6" ${inR(y) ? '' : 'stroke-opacity="0.35"'}/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${f(rad(2020))}" fill="none" stroke="#354354" stroke-width="0.6" stroke-dasharray="2 4"/>`;
    // community sectors
    for (const c of D.communities) {
      const y = c.year, st = D.step[y];
      const a0 = ang[y][c.members[0]] - st * 0.5, a1 = ang[y][c.members[c.members.length - 1]] + st * 0.5;
      const r1 = rad(y) - band, r2 = rad(y) + band, large = a1 - a0 > Math.PI ? 1 : 0;
      const [x1, y1] = pt(cx, cy, r2, a0), [x2, y2] = pt(cx, cy, r2, a1), [x3, y3] = pt(cx, cy, r1, a1), [x4, y4] = pt(cx, cy, r1, a0);
      const d = `M${f(x1)},${f(y1)}A${f(r2)},${f(r2)} 0 ${large} 1 ${f(x2)},${f(y2)}L${f(x3)},${f(y3)}A${f(r1)},${f(r1)} 0 ${large} 0 ${f(x4)},${f(y4)}Z`;
      const t = stabT(c.stability ?? 1), op = o.stability === false ? 0.16 : 0.06 + 0.36 * t;
      const dim = inR(y) ? 1 : 0.25;
      s += `<path class="sec" data-com="${c.id}" d="${d}" fill="#A8B5C5" fill-opacity="${f(op * dim, 3)}" stroke="#A8B5C5" stroke-opacity="${f(0.25 * dim, 2)}" stroke-width="0.5"/>`;
      if (o.stability !== false && (c.stability ?? 1) < 0.5) s += `<path d="${d}" fill="url(#hatch${o.id || ''})" opacity="${dim}" pointer-events="none"/>`;
    }
    // trajectories
    const order = Object.keys(D.countries).filter(c => Y.some(y => ang[y][c] !== undefined));
    order.sort((a, b) => (CASE[a] ? 1 : 0) - (CASE[b] ? 1 : 0));
    const sel = new Set(o.sel || []);
    for (const c of order) {
      const k = CASE[c];
      let d = '';
      for (let i = 0; i < Y.length - 1; i++) {
        const a = Y[i], b = Y[i + 1];
        if (ang[a][c] === undefined || ang[b][c] === undefined || !inR(a) || !inR(b)) continue;
        const t0 = ang[a][c], dd = wrap(ang[b][c] - t0), ra = rad(a), rb = rad(b);
        for (let j = 0; j <= 16; j++) {
          const u = j / 16, [x, yy] = pt(cx, cy, ra + (rb - ra) * u, t0 + dd * smooth(u));
          d += (j === 0 ? 'M' : 'L') + f(x) + ',' + f(yy);
        }
      }
      const hi = k && o.cases !== false;
      if (!hi && o.background === false) continue;
      const col = hi ? CASE_COL[k] : '#8494A8';
      const w = hi ? 2.1 : 0.75, op = hi ? 0.95 : 0.42;
      if (d) s += `<path class="trj${hi ? ' case' : ''}" data-c="${c}" d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round" ${hi && CASE_DASH[k] ? `stroke-dasharray="${CASE_DASH[k]}"` : ''}/>`;
      if (d && o.interactive) s += `<path class="hit" data-c="${c}" d="${d}" fill="none" stroke="transparent" stroke-width="7"/>`;
      for (const y of Y) if (ang[y][c] !== undefined && inR(y)) {
        const [x, yy] = pt(cx, cy, rad(y), ang[y][c]);
        s += `<circle class="dot${hi ? ' case' : ''}" data-c="${c}" data-y="${y}" cx="${f(x)}" cy="${f(yy)}" r="${hi ? 2.4 : 1.1}" fill="${col}" fill-opacity="${hi ? 1 : 0.7}"/>`;
      }
    }
    // labels: once per country, radially outside its last ring
    for (const c of order) {
      const ys = Y.filter(y => ang[y][c] !== undefined && inR(y));
      if (!ys.length) continue;
      const y = ys[ys.length - 1], th = ang[y][c], k = CASE[c] && o.cases !== false;
      const outer = y === 2025;
      if (!outer && !k && !o.innerLabels) continue;
      const r = rad(y) + band + 4;
      const [x, yy] = pt(cx, cy, r, th);
      let deg = th * 180 / Math.PI - 90, anchor = 'start';
      if (th > Math.PI) { deg += 180; anchor = 'end'; }
      const fs = k ? (o.fsCase || 10.5) : (o.fs || 8.6);
      s += `<text class="lab${k ? ' case' : ''}" data-c="${c}" x="${f(x)}" y="${f(yy)}" transform="rotate(${f(deg)} ${f(x)} ${f(yy)})" text-anchor="${anchor}" dominant-baseline="central" font-size="${fs}" fill="${k ? CASE_COL[CASE[c]] : (outer ? '#A8B5C5' : '#7d8a9b')}" font-weight="${k ? 700 : 400}">${esc(D.countries[c].name)}</text>`;
    }
    // wedge: year labels and ARI between consecutive contests
    const lab = (r, txt, cls, fs, fill, fw = 600) => `<text class="${cls}" x="${cx}" y="${f(cy - r)}" text-anchor="middle" dominant-baseline="central" font-size="${fs}" fill="${fill}" font-weight="${fw}" stroke="#0D1522" stroke-width="3" paint-order="stroke">${txt}</text>`;
    for (const y of Y) s += lab(rad(y), y, 'yr', o.fsYear || 10, inR(y) ? '#F4F1EA' : '#5b6878');
    s += lab(rad(2020), '2020 · no contest', 'yr', (o.fsYear || 10) * 0.72, '#7d8a9b', 400);
    if (o.ari !== false) for (let i = 0; i < Y.length - 1; i++) {
      const a = D.ariMap[Y[i]]; if (!a) continue;
      const rm = (rad(Y[i]) + rad(Y[i + 1])) / 2 + (Y[i] === 2019 ? (rad(2021) - rad(2019)) * 0.25 : 0);
      s += `<g class="ari" data-a="${Y[i]}">` + lab(rm, (a.ari < 0 ? '−' : '') + f(Math.abs(a.ari), 2), 'ariv', o.fsAri || 8.4, '#D6AD68', 500) + `</g>`;
    }
    if (o.markers) for (const m of o.markers) {
      const [x, yy] = pt(cx, cy, rad(m.y) + (m.dr || 0), (m.a ?? ang[m.y][m.c]) + (m.da || 0));
      s += `<g class="mk"><circle cx="${f(x)}" cy="${f(yy)}" r="8" fill="#F4F1EA" stroke="#0D1522" stroke-width="1.5"/><text x="${f(x)}" y="${f(yy)}" text-anchor="middle" dominant-baseline="central" font-size="9.5" font-weight="700" fill="#0D1522">${m.n}</text></g>`;
    }
    s += `</g></svg>`;
    return s;
  }

  /* ---------------------------------------------------------------- Graph 02: Beyond the Gravity */
  function anomalyGeom(D, o = {}) {
    prep(D);
    const srcs = [...new Set(D.pairs.map(p => p.f))];
    const key = c => REGIONS.indexOf(REGION[c] || 'Other') * 100 + 0;
    srcs.sort((a, b) => key(a) - key(b) || D.countries[a].name.localeCompare(D.countries[b].name));
    const all = [...new Set(D.pairs.flatMap(p => [p.f, p.t]))];
    all.sort((a, b) => key(a) - key(b) || D.countries[a].name.localeCompare(D.countries[b].name));
    const rank = Object.fromEntries(all.map((c, i) => [c, i]));
    const by = {}; D.pairs.forEach(p => (by[p.f] ||= []).push(p));
    const gap = 0.012 * TAU, total = TAU - gap * srcs.length;
    const nAll = D.pairs.length;
    let a = gap / 2;
    const sector = {}, pos = new Map();
    for (const c of srcs) {
      const ps = by[c].sort((x, y) => rank[x.t] - rank[y.t]);
      const w = total * ps.length / nAll;
      sector[c] = [a, a + w];
      ps.forEach((p, i) => pos.set(p, a + w * (i + 0.5) / ps.length));
      a += w + gap;
    }
    return { srcs, sector, pos };
  }
  const effect = (p, mode) => mode === 'rate' ? (p.o - p.mu) / p.n : p.z;

  function anomaly(D, o = {}) {
    const G = anomalyGeom(D, o);
    const S = o.size || 520, cx = S / 2, cy = S / 2, R = S * (o.rfrac || 0.40);
    const mode = o.effect || 'z';
    const vals = D.pairs.map(p => Math.abs(effect(p, mode) ?? 0));
    const vmax = mode === 'z' ? 8 : Math.ceil(Math.max(...vals) * 10) / 10;
    const rr = v => R * Math.sqrt(Math.min(Math.abs(v), vmax) / vmax);
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" class="anom" role="img" aria-label="Beyond the Gravity: every tested jury pair placed by how far it departs from the popularity null model">`;
    s += `<g class="zoomable">`;
    const grid = mode === 'z' ? [1, 2, 4, 6, 8] : [0.1, 0.2, 0.4, 0.6].filter(v => v <= vmax);
    for (const g of grid) {
      s += `<circle cx="${cx}" cy="${cy}" r="${f(rr(g))}" fill="none" stroke="#354354" stroke-width="0.6"/>`;
      s += `<text x="${cx + 3}" y="${f(cy - rr(g) - 2)}" font-size="${o.fsGrid || 7.5}" fill="#7d8a9b">${mode === 'z' ? '|z| ' + g : '±' + g}</text>`;
    }
    s += `<circle cx="${cx}" cy="${cy}" r="2" fill="#7d8a9b"/>`;
    // source sectors: thin arcs + names
    for (const c of G.srcs) {
      const [a0, a1] = G.sector[c], rO = R + 6;
      const [x1, y1] = pt(cx, cy, rO, a0), [x2, y2] = pt(cx, cy, rO, a1);
      s += `<path d="M${f(x1)},${f(y1)}A${rO},${rO} 0 0 1 ${f(x2)},${f(y2)}" fill="none" stroke="#657487" stroke-width="1.4" class="srcarc" data-c="${c}"/>`;
      const am = (a0 + a1) / 2, [lx, ly] = pt(cx, cy, rO + 5, am);
      let deg = am * 180 / Math.PI - 90, anchor = 'start';
      if (am > Math.PI) { deg += 180; anchor = 'end'; }
      s += `<text class="slab" data-c="${c}" x="${f(lx)}" y="${f(ly)}" transform="rotate(${f(deg)} ${f(lx)} ${f(ly)})" text-anchor="${anchor}" dominant-baseline="central" font-size="${o.fsSrc || 7}" fill="${CASE[c] ? CASE_COL[CASE[c]] : '#A8B5C5'}">${c}</text>`;
    }
    // region labels outside
    if (o.regions !== false) {
      const reg = {};
      for (const c of G.srcs) { const r = REGION[c] || 'Other'; (reg[r] ||= []).push(...G.sector[c]); }
      for (const [r, as] of Object.entries(reg)) {
        if (r === 'Other') continue;
        const am = (Math.min(...as) + Math.max(...as)) / 2, [x, y] = pt(cx, cy, R + (o.regionPad || 30), am);
        s += `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" font-size="${o.fsReg || 8.5}" fill="#7d8a9b" font-style="italic">${r}</text>`;
      }
    }
    const show = o.filter || (() => true);
    const ps = [...D.pairs].sort((a, b) => (effect(a, mode) ?? 0) - (effect(b, mode) ?? 0));
    for (const p of ps) {
      const v = effect(p, mode); if (v === null || v === undefined) continue;
      const th = G.pos.get(p), r = rr(v), [x, y] = pt(cx, cy, r, th);
      const k = CASE[p.f] && CASE[p.f] === CASE[p.t] ? CASE[p.f] : null;
      const vis = show(p) ? 1 : 0.06;
      const rad = o.dot || 2.1;
      if (v >= 0) s += `<circle class="pp" data-p="${p.f}>${p.t}" cx="${f(x)}" cy="${f(y)}" r="${k ? rad * 1.45 : rad}" fill="${k ? CASE_COL[k] : '#E8E1D3'}" fill-opacity="${f((k ? 1 : 0.62) * vis, 2)}" ${p.sig ? `stroke="#F4F1EA" stroke-width="1.6" stroke-opacity="${vis}"` : ''}/>`;
      else s += `<circle class="pp" data-p="${p.f}>${p.t}" cx="${f(x)}" cy="${f(y)}" r="${rad * 0.9}" fill="none" stroke="#6f8fb8" stroke-width="0.7" stroke-opacity="${f(0.55 * vis, 2)}"/>`;
      if (p.sig) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${rad * 3.2}" fill="none" stroke="#F4F1EA" stroke-width="1" stroke-opacity="${vis}" pointer-events="none"/>`;
    }
    for (const L of (o.labels || [])) {
      const p = D.pairIndex[L.p]; if (!p) continue;
      const v = effect(p, mode), th = G.pos.get(p), [x, y] = pt(cx, cy, rr(v), th);
      const tx = x + (L.dx || 0), ty = y + (L.dy || 0);
      const k = CASE[p.f] && CASE[p.f] === CASE[p.t] ? CASE[p.f] : null;
      s += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(tx)}" y2="${f(ty)}" stroke="#A8B5C5" stroke-width="0.6"/>`;
      s += `<text x="${f(tx)}" y="${f(ty)}" text-anchor="${L.anchor || 'start'}" dominant-baseline="central" font-size="${o.fsLab || 9}" font-weight="${p.sig ? 700 : 400}" fill="${k ? CASE_COL[k] : '#A8B5C5'}" stroke="#0D1522" stroke-width="3" paint-order="stroke">${esc(L.text)}</text>`;
    }
    s += `</g></svg>`;
    return s;
  }

  function nullHist(p, o = {}) {
    const W = o.w || 260, H = o.h || 120, m = { l: 26, r: 8, t: 10, b: 24 };
    const h = [...p.h]; while (h.length <= p.o) h.push(0);
    const n = h.reduce((a, b) => a + b, 0), mx = Math.max(...h) / n;
    const bw = (W - m.l - m.r) / h.length;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="hist" role="img" aria-label="Simulated null distribution">`;
    h.forEach((c, k) => {
      const v = c / n, bh = (H - m.t - m.b) * v / mx, x = m.l + k * bw;
      s += `<rect x="${f(x + 1)}" y="${f(H - m.b - bh)}" width="${f(bw - 2)}" height="${f(Math.max(bh, c ? 0.6 : 0))}" fill="#657487"/>`;
      s += `<text x="${f(x + bw / 2)}" y="${H - m.b + 10}" text-anchor="middle" font-size="${o.fs || 8}" fill="#A8B5C5">${k}</text>`;
    });
    const ox = m.l + (p.o + 0.5) * bw, mux = m.l + (p.mu + 0.5) * bw;
    s += `<line x1="${f(mux)}" y1="${m.t - 2}" x2="${f(mux)}" y2="${H - m.b}" stroke="#D6AD68" stroke-dasharray="2 2"/>`;
    s += `<line x1="${f(ox)}" y1="${m.t - 4}" x2="${f(ox)}" y2="${H - m.b}" stroke="#F06A9B" stroke-width="2"/>`;
    s += `<text x="${f(ox - 3)}" y="${m.t + 2}" text-anchor="end" font-size="${o.fs || 8}" fill="#F06A9B" font-weight="700">observed ${p.o}</text>`;
    s += `<text x="${f(mux + 3)}" y="${m.t + 14}" font-size="${o.fs || 8}" fill="#D6AD68">expected ${f(p.mu, 2)}</text>`;
    s += `<text x="${m.l}" y="${H - 3}" font-size="${o.fs || 8}" fill="#7d8a9b">${o.caption ?? `10s and 12s in ${p.n} finals, in each of ${n.toLocaleString('en')} simulated contests`}</text>`;
    s += `<text x="${m.l - 4}" y="${H - m.b}" text-anchor="end" font-size="${o.fs || 8}" fill="#7d8a9b">0</text>`;
    s += `<text x="${m.l - 4}" y="${m.t + 4}" text-anchor="end" font-size="${o.fs || 8}" fill="#7d8a9b">${Math.round(mx * 100)}%</text>`;
    return s + `</svg>`;
  }

  /* ---------------------------------------------------------------- Graph 03: The Gravity Filter */
  function gravity(D, o = {}) {
    prep(D);
    const Wd = o.w || 520, H = o.h || 420, pad = o.pad || 26;
    const mode = o.mode || 'observed', lam = o.lambda ?? 1;
    const nodes = Object.entries(D.countries).filter(([, c]) => c.xy);
    const X = c => pad + D.countries[c].xy[0] * (Wd - 2 * pad), Yp = c => pad + (1 - D.countries[c].xy[1]) * (H - 2 * pad);
    const sizeBy = o.size || 'pop';
    const vmax = Math.max(...nodes.map(([, c]) => (sizeBy === 'pr' ? c.pr : c.pop) || 0));
    const nr = c => { const v = (sizeBy === 'pr' ? D.countries[c].pr : D.countries[c].pop) || 0; return (o.rmin || 2) + (o.rmax || 10) * Math.sqrt(v / vmax); };
    const k = o.wscale || 0.55;
    const weight = p => mode === 'observed' ? p.o : mode === 'expected' ? p.mu : mode === 'sig' ? (p.sig ? p.o - p.mu : 0) : p.o - lam * p.mu;
    const keep = o.filter || (() => true);
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${H}" class="grav" role="img" aria-label="Gravity filter: ${esc(mode)} network">`;
    s += `<defs>`;
    for (const [id, col] of [['w', '#C9C2B4'], ['a', '#D6AD68'], ['b', '#6f8fb8'], ['gc', CASE_COL.gc], ['si', CASE_COL.si], ['db', CASE_COL.db], ['sw', CASE_COL.sw]])
      s += `<marker id="ar${o.id || ''}${id}" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="${o.arrow || 4}" markerHeight="${o.arrow || 4}" orient="auto"><path d="M0,0L6,3L0,6Z" fill="${col}"/></marker>`;
    s += `</defs><g class="zoomable">`;
    const ps = [...D.pairs].map(p => [p, weight(p)]).filter(([p, w]) => Math.abs(w) > (o.minw ?? 0.05) && keep(p, w));
    ps.sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]));
    for (const [p, w] of ps) {
      const x1 = X(p.f), y1 = Yp(p.f), x2 = X(p.t), y2 = Yp(p.t);
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
      const r1 = nr(p.f) + 1, r2 = nr(p.t) + 2.5;
      const sx = x1 + dx / L * r1, sy = y1 + dy / L * r1, ex = x2 - dx / L * r2, ey = y2 - dy / L * r2;
      const mx = (sx + ex) / 2 - dy / L * L * 0.12, my = (sy + ey) / 2 + dx / L * L * 0.12;
      const kc = CASE[p.f] && CASE[p.f] === CASE[p.t] ? CASE[p.f] : null;
      let col, dash = '', op, mk;
      if (mode === 'expected') { col = '#D6AD68'; dash = '3 2'; op = 0.18 + 0.5 * Math.min(w / 3, 1); mk = 'a'; }
      else if (w >= 0) { col = mode === 'observed' ? '#C9C2B4' : '#E8E1D3'; op = 0.14 + 0.6 * Math.min(w / 4, 1); mk = 'w'; }
      else { col = '#6f8fb8'; dash = '2.5 2'; op = 0.12 + 0.55 * Math.min(-w / 2, 1); mk = 'b'; }
      if (kc && o.cases !== false && (w > 0 || mode === 'expected')) { col = CASE_COL[kc]; op = 0.95; mk = kc; dash = mode === 'expected' ? '3 2' : ''; }
      if (mode === 'sig') { op = 1; }
      const sw = Math.max(0.35, Math.abs(w) * k);
      s += `<path class="ed" data-p="${p.f}>${p.t}" d="M${f(sx)},${f(sy)}Q${f(mx)},${f(my)} ${f(ex)},${f(ey)}" fill="none" stroke="${col}" stroke-width="${f(sw, 2)}" stroke-opacity="${f(op, 2)}" ${dash ? `stroke-dasharray="${dash}"` : ''} ${Math.abs(w) >= (o.arrowMin ?? 1) || mode === 'sig' ? `marker-end="url(#ar${o.id || ''}${mk})"` : ''}/>`;
    }
    for (const [c] of nodes) {
      const kc = CASE[c];
      s += `<circle class="nd" data-c="${c}" cx="${f(X(c))}" cy="${f(Yp(c))}" r="${f(nr(c), 2)}" fill="${kc ? CASE_COL[kc] : '#657487'}" fill-opacity="${kc ? 0.9 : 0.75}" stroke="#0D1522" stroke-width="0.8"/>`;
      if (o.labels !== false) s += `<text class="nl" data-c="${c}" x="${f(X(c))}" y="${f(Yp(c) - nr(c) - 2.5)}" text-anchor="middle" font-size="${o.fsNode || 7}" fill="${kc ? CASE_COL[kc] : '#A8B5C5'}" font-weight="${kc ? 700 : 400}" stroke="#0D1522" stroke-width="2.4" paint-order="stroke">${c}</text>`;
    }
    s += `</g></svg>`;
    return s;
  }

  /* ---------------------------------------------------------------- facts used in text, computed from the data */
  function facts(D) {
    prep(D);
    const Y = D.years;
    const shared = (a, b) => { let n = 0, m = 0; for (const y of Y) { const v = sameCom(D, y, a, b); if (v !== null) { m++; n += v; } } return [n, m]; };
    const into = c => D.pairs.filter(p => p.t === c);
    const se = into('SE');
    const coYears = (a, b) => Y.map(y => [y, co(D, y, a, b)]);
    const cs = D.communities.filter(c => c.size > 1);
    const meanStab = cs.reduce((s, c) => s + c.stability, 0) / cs.length;
    const runAri = Y.reduce((s, y) => s + D.run_ari[y], 0) / Y.length;
    const conAri = D.ari.reduce((s, a) => s + a.ari, 0) / D.ari.length;
    return {
      grcy: shared('GR', 'CY'), smit: shared('SM', 'IT'), debe: shared('DE', 'BE'),
      grcyCo: coYears('GR', 'CY'), smitCo: coYears('SM', 'IT'),
      seIn: { o: se.reduce((s, p) => s + p.o, 0), mu: se.reduce((s, p) => s + p.mu, 0), n: se.length, sig: se.filter(p => p.sig).length },
      debeTop: (D.pairIndex['DE>BE']?.o || 0) + (D.pairIndex['BE>DE']?.o || 0),
      meanStab, minStab: Math.min(...cs.map(c => c.stability)), maxStab: Math.max(...cs.map(c => c.stability)),
      lowStab: cs.filter(c => c.stability < 0.5).length, nCom: cs.length,
      runAri, conAri,
      sig: D.pairs.filter(p => p.sig), pos: D.pairs.filter(p => p.z > 0).length,
      highZnotSig: D.pairs.filter(p => !p.sig && p.z >= 4).sort((a, b) => b.z - a.z),
      observedEdges: D.pairs.filter(p => p.o > 0).length,
    };
  }

  return { orbits, anomaly, anomalyGeom, nullHist, gravity, facts, prep, co, sameCom, CASE, CASE_COL, REGION, esc, f, stabClass };
})();
if (typeof module !== 'undefined') module.exports = V2;
