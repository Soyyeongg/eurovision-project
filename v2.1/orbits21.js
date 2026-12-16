/* Version 2.1 drawing code, shared by the interactive page, the poster and the SVG export.
   Same data and the same geometry as Version 2; what changes is the visual hierarchy, the labelling,
   a Cartesian anomaly view (Statistical Escape) and a two-state Gravity Filter.
   Every function returns an SVG string. Colours come from a theme so the poster can also print on white. */
const V21 = (() => {
  const TAU = Math.PI * 2;
  const THEMES = {
    dark: {
      bg: '#0D1522', ink: '#F4F1EA', ink2: '#C9D2DD', ink3: '#9AA8B9', grid: '#2A3849', ring: '#3A4A5E',
      bgLine: '#8A9AB0', sector: '#A8B5C5', node: '#5E6E84', pos: '#E8E1D3', neg: '#86A7D4',
      gc: '#F06A9B', gc2: '#FFB8CF', si: '#55D6D9', si2: '#B4F2F3', db: '#B3A6D6', sw: '#E0B46A',
    },
    light: {
      bg: '#FBF9F4', ink: '#14202F', ink2: '#3A4757', ink3: '#5A6676', grid: '#D5DBE3', ring: '#C3CBD6',
      bgLine: '#7D8999', sector: '#53657C', node: '#9AA6B6', pos: '#3A4757', neg: '#3D6CB0',
      gc: '#C72F6B', gc2: '#E77FA6', si: '#0B767B', si2: '#57BFC4', db: '#6C58A6', sw: '#8F600B', labelBase: true,
    },
  };
  // trajectory hierarchy: tier 1 = the two significant stories, tier 2 = supporting cases
  const STYLE = {
    GR: { tier: 1, col: 'gc', dash: '', w: 3.0 },
    CY: { tier: 1, col: 'gc2', dash: '7 3', w: 2.6 },
    SM: { tier: 1, col: 'si', dash: '', w: 3.0 },
    IT: { tier: 1, col: 'si2', dash: '7 3', w: 2.6 },
    DE: { tier: 2, col: 'db', dash: '', w: 1.5 },
    BE: { tier: 2, col: 'db', dash: '4 3', w: 1.5 },
    SE: { tier: 2, col: 'sw', dash: '', w: 1.6 },
  };
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const f = (v, d = 1) => (+v).toFixed(d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const smooth = u => u * u * (3 - 2 * u);
  const pt = (cx, cy, r, th) => [cx + r * Math.sin(th), cy - r * Math.cos(th)];
  const minus = v => (v < 0 ? '−' : '') + Math.abs(v);
  const halo = (T, w = 3) => `stroke="${T.bg}" stroke-width="${w}" paint-order="stroke" stroke-linejoin="round"`;

  function prep(D) {
    if (D._ready21) return D;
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
    D._ready21 = true;
    return D;
  }
  const co = (D, y, a, b) => { const k = a < b ? a + b : b + a; const ang = D.layout.angle[y];
    return ang[a] === undefined || ang[b] === undefined ? null : (D.co[y][k] || 0); };
  const sameCom = (D, y, a, b) => { const A = D.memberOf[y + a], B = D.memberOf[y + b]; return A && B ? A === B : null; };
  const stabClass = s => s >= 0.8 ? 'high' : s >= 0.5 ? 'mid' : 'low';

  function facts(D) {
    prep(D);
    const Y = D.years;
    const shared = (a, b) => { let n = 0, m = 0; for (const y of Y) { const v = sameCom(D, y, a, b); if (v !== null) { m++; n += v; } } return [n, m]; };
    const se = D.pairs.filter(p => p.t === 'SE');
    const cs = D.communities.filter(c => c.size > 1);
    const L = D.layout, metric = name => L.metrics.find(m => m.layout.startsWith(name));
    const opt = L.metrics.find(m => m.layout === L.chosen), rnd = metric('Random (mean'), v1c = metric('Version 1 order');
    return {
      grcy: shared('GR', 'CY'), smit: shared('SM', 'IT'), debe: shared('DE', 'BE'),
      grcyCo: Y.map(y => [y, co(D, y, 'GR', 'CY')]), smitCo: Y.map(y => [y, co(D, y, 'SM', 'IT')]),
      seIn: { o: se.reduce((s, p) => s + p.o, 0), mu: se.reduce((s, p) => s + p.mu, 0), n: se.length, sig: se.filter(p => p.sig).length },
      debeTop: (D.pairIndex['DE>BE']?.o || 0) + (D.pairIndex['BE>DE']?.o || 0),
      meanStab: cs.reduce((s, c) => s + c.stability, 0) / cs.length,
      minStab: Math.min(...cs.map(c => c.stability)), maxStab: Math.max(...cs.map(c => c.stability)),
      lowStab: cs.filter(c => c.stability < 0.5).length, nCom: cs.length,
      runAri: Y.reduce((s, y) => s + D.run_ari[y], 0) / Y.length,
      conAri: D.ari.reduce((s, a) => s + a.ari, 0) / D.ari.length,
      sig: D.pairs.filter(p => p.sig), pos: D.pairs.filter(p => p.z > 0).length, neg: D.pairs.filter(p => p.z < 0).length,
      observedEdges: D.pairs.filter(p => p.o > 0).length,
      cross: { opt: opt.crossings, rnd: rnd.crossings, rndSd: L.metrics.find(m => m.layout === 'Random (sd)').crossings,
        alpha: metric('Alphabetical').crossings, v1circ: v1c.crossings, v1lin: L.v1_linear_crossings },
      lessThanRandom: 1 - opt.crossings / rnd.crossings, lessThanV1: 1 - opt.crossings / L.v1_linear_crossings,
    };
  }

  /* ================================================================ Graph 01: Alliance Orbits */
  function orbitGeom(D, o) {
    const S = o.size || 700, cx = o.cx ?? S / 2, cy = o.cy ?? S / 2, R = S * (o.rfrac || 0.395);
    const r0 = D.layout.r0;
    const rad = y => R * (r0 + (1 - r0) * (y - 2016) / 9);
    const band = R * (1 - r0) / 9 * (o.bandFrac || 0.30);
    const ang = o.layout === 'refined' ? D.layout_refined.angle : D.layout.angle;
    return { S, cx, cy, R, rad, band, ang };
  }
  function comArc(D, G, c) {
    const st = D.step[c.year], as = c.members.map(m => G.ang[c.year][m]);
    return [Math.min(...as) - st * 0.5, Math.max(...as) + st * 0.5];
  }
  function sectorPath(G, a0, a1, r1, r2) {
    const { cx, cy } = G, large = a1 - a0 > Math.PI ? 1 : 0;
    const [x1, y1] = pt(cx, cy, r2, a0), [x2, y2] = pt(cx, cy, r2, a1), [x3, y3] = pt(cx, cy, r1, a1), [x4, y4] = pt(cx, cy, r1, a0);
    return `M${f(x1)},${f(y1)}A${f(r2)},${f(r2)} 0 ${large} 1 ${f(x2)},${f(y2)}L${f(x3)},${f(y3)}A${f(r1)},${f(r1)} 0 ${large} 0 ${f(x4)},${f(y4)}Z`;
  }
  function trajPath(D, G, c, inR) {
    const Y = D.years; let d = '';
    for (let i = 0; i < Y.length - 1; i++) {
      const a = Y[i], b = Y[i + 1];
      if (G.ang[a][c] === undefined || G.ang[b][c] === undefined || !inR(a) || !inR(b)) continue;
      const t0 = G.ang[a][c], dd = wrap(G.ang[b][c] - t0), ra = G.rad(a), rb = G.rad(b);
      for (let j = 0; j <= 20; j++) {
        const u = j / 20, [x, yy] = pt(G.cx, G.cy, ra + (rb - ra) * u, t0 + dd * smooth(u));
        d += (j === 0 ? 'M' : 'L') + f(x) + ',' + f(yy);
      }
    }
    return d;
  }
  // sector fill opacity as a function of stability (shared by the graph and its legend)
  const stabOpacity = (s, mode) => mode === 'none' ? 0.12 : 0.04 + 0.26 * clamp((s - 0.35) / 0.6, 0, 1);

  function orbits(D, o = {}) {
    prep(D);
    const T = THEMES[o.theme || 'dark'], G = orbitGeom(D, o), { S, cx, cy, R, rad, band, ang } = G, Y = D.years;
    const id = o.id || '';
    const range = o.range || [2016, 2025], inR = y => y >= range[0] && y <= range[1];
    const unc = o.uncertainty || 'combined';   // combined | opacity | hatch | boundary | none
    const W = o.width || S, H = o.height || S;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="orb" role="img" aria-label="${esc(o.aria || 'Alliance Orbits: yearly voting communities from 2016 (centre) to 2025 (edge)')}" font-family="Inter, Arial, sans-serif">`;
    s += `<defs><pattern id="hatch${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${T.sector}" stroke-width="0.9" stroke-opacity="0.55"/></pattern></defs>`;
    if (o.bgRect) s += `<rect width="${W}" height="${H}" fill="${T.bg}"/>`;
    s += `<g class="zoomable">`;
    for (const y of Y) s += `<circle cx="${cx}" cy="${cy}" r="${f(rad(y))}" fill="none" stroke="${T.ring}" stroke-width="0.6" ${inR(y) ? '' : 'stroke-opacity="0.35"'}/>`;
    s += `<circle cx="${cx}" cy="${cy}" r="${f(rad(2020))}" fill="none" stroke="${T.ring}" stroke-width="0.8" stroke-dasharray="1.5 4"/>`;
    // communities
    for (const c of D.communities) {
      const y = c.year, [a0, a1] = comArc(D, G, c);
      const d = sectorPath(G, a0, a1, rad(y) - band, rad(y) + band);
      const st = c.stability ?? 1, low = c.size > 1 && st < 0.5, dim = inR(y) ? 1 : 0.25;
      const op = unc === 'hatch' || unc === 'boundary' ? 0.16 : stabOpacity(st, unc);
      const dashed = unc === 'boundary' && low;
      s += `<path class="sec" data-com="${c.id}" d="${d}" fill="${T.sector}" fill-opacity="${f(op * dim, 3)}" stroke="${T.sector}" stroke-opacity="${f((dashed ? 0.9 : 0.22) * dim, 2)}" stroke-width="${dashed ? 1 : 0.5}" ${dashed ? 'stroke-dasharray="2.5 2"' : ''}/>`;
      if (((unc === 'combined' || unc === 'hatch') && low) || (unc === 'hatch' && st < 0.8 && c.size > 1)) s += `<path d="${d}" fill="url(#hatch${id})" opacity="${dim}" pointer-events="none"/>`;
    }
    // trajectories in three tiers, background first
    const present = Object.keys(D.countries).filter(c => Y.some(y => ang[y][c] !== undefined));
    const tier = c => STYLE[c] && o.cases !== false ? STYLE[c].tier : 3;
    present.sort((a, b) => tier(b) - tier(a));
    for (const c of present) {
      const t = tier(c), d = trajPath(D, G, c, inR);
      if (t === 3 && o.background === false) continue;
      const st = STYLE[c], col = t < 3 ? T[st.col] : T.bgLine;
      if (d && t === 1) s += `<path d="${d}" fill="none" stroke="${T.bg}" stroke-width="${st.w + 3}" stroke-opacity="0.85" stroke-linecap="round" pointer-events="none"/>`;
      const w = t === 3 ? (o.bgWidth || 0.7) : st.w, op = t === 3 ? (o.bgOpacity ?? 0.42) : t === 2 ? 0.8 : 1;
      if (d) s += `<path class="trj t${t}${t < 3 ? ' case' : ''}" data-c="${c}" d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round" ${t < 3 && st.dash ? `stroke-dasharray="${st.dash}"` : ''}/>`;
      if (d && o.interactive) s += `<path class="hit" data-c="${c}" d="${d}" fill="none" stroke="transparent" stroke-width="8"/>`;
      for (const y of Y) if (ang[y][c] !== undefined && inR(y)) {
        const [x, yy] = pt(cx, cy, rad(y), ang[y][c]);
        const r = t === 1 ? 3.1 : t === 2 ? 1.9 : 1.0;
        s += `<circle class="dot t${t}${t < 3 ? ' case' : ''}" data-c="${c}" data-y="${y}" cx="${f(x)}" cy="${f(yy)}" r="${r}" fill="${col}" fill-opacity="${t === 3 ? 0.55 : 1}" ${t === 1 ? `stroke="${T.bg}" stroke-width="1"` : ''}/>`;
      }
    }
    s += yearLabels(D, G, T, o, inR);
    s += countryLabels(D, G, T, o, present, tier, inR);
    if (o.centre) {
      const C = o.centre;
      s += `<g class="centre" pointer-events="none"><text x="${cx}" y="${f(cy - 4)}" text-anchor="middle" font-size="${C.fsBig || 40}" font-weight="700" fill="${T.ink}" font-family="IBM Plex Mono, monospace" ${halo(T, 4)}>${esc(C.big)}</text>`;
      (C.lines || []).forEach((l, i) => { s += `<text x="${cx}" y="${f(cy + 14 + i * (C.fs || 10.5) * 1.3)}" text-anchor="middle" font-size="${C.fs || 10.5}" fill="${i === 0 ? T.ink : T.ink2}" font-weight="${i === 0 ? 600 : 400}" ${halo(T, 3)}>${esc(l)}</text>`; });
      s += `</g>`;
    }
    if (o.ariRing) for (let i = 0; i < Y.length - 1; i++) {
      // optional: ARI of each consecutive pair, on a short tick below the corridor (interactive page only)
      const a = D.ariMap[Y[i]]; if (!a) continue;
      const rm = (rad(Y[i]) + rad(Y[i + 1])) / 2 + (Y[i] === 2019 ? (rad(2021) - rad(2019)) * 0.25 : 0);
      const [x, yy] = pt(cx, cy, rm, Math.PI);
      s += `<g class="ari" data-a="${Y[i]}"><text x="${f(x)}" y="${f(yy)}" text-anchor="middle" dominant-baseline="central" font-size="${o.fsAri || 9}" fill="${T.sw}" ${halo(T, 3)}>${minus(+f(a.ari, 2))}</text></g>`;
    }
    for (const n of (o.notes || [])) s += note(D, G, T, n);
    s += `</g></svg>`;
    return s;
  }

  function yearLabels(D, G, T, o, inR) {
    const { cx, cy, R, rad } = G, Y = D.years, mode = o.yearLabels || 'corridor', fs = o.fsYear || 11;
    let s = '';
    const txt = (x, y, t, anchor, fill, size = fs, fw = 600) => `<text class="yr" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}" dominant-baseline="central" font-size="${size}" font-weight="${fw}" fill="${fill}" ${halo(T, 3.5)}>${t}</text>`;
    const col = y => inR(y) ? T.ink : T.ink3;
    if (mode === 'axis') {          // Version 2: years and ARI values interleaved on one axis
      for (const y of Y) s += txt(cx, cy - rad(y), y, 'middle', col(y));
      s += txt(cx, cy - rad(2020), '2020 · no contest', 'middle', T.ink3, fs * 0.72, 400);
      for (let i = 0; i < Y.length - 1; i++) {
        const a = D.ariMap[Y[i]]; if (!a) continue;
        const rm = (rad(Y[i]) + rad(Y[i + 1])) / 2 + (Y[i] === 2019 ? (rad(2021) - rad(2019)) * 0.25 : 0);
        s += txt(cx, cy - rm, minus(+f(a.ari, 2)), 'middle', T.sw, fs * 0.8, 500);
      }
    } else if (mode === 'corridor') {   // years only, in the empty wedge, ring ticks at both wedge edges
      const half = D.layout.wedge_deg / 2 * Math.PI / 180;
      for (const y of Y) {
        for (const sg of [-1, 1]) { const [x1, y1] = pt(cx, cy, rad(y), sg * half * 0.55), [x2, y2] = pt(cx, cy, rad(y), sg * half * 0.95); s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${T.ink3}" stroke-width="0.8"/>`; }
        s += txt(cx, cy - rad(y), y, 'middle', col(y));
      }
      s += txt(cx, cy - rad(2020), 'no contest', 'middle', T.ink3, fs * 0.72, 400);
    } else if (mode === 'stagger') {
      Y.forEach((y, i) => s += txt(cx + (i % 2 ? 1 : -1) * fs * 1.25, cy - rad(y), y, 'middle', col(y), fs * 0.9));
    } else if (mode === 'leader') {     // a column to the left of the circle, joined to each ring's top
      const x0 = cx - R - 34;
      for (const y of Y) { const yy = cy - rad(y); s += `<line x1="${f(x0 + 4)}" y1="${f(yy)}" x2="${f(cx)}" y2="${f(yy)}" stroke="${T.ink3}" stroke-width="0.6" stroke-dasharray="1 2"/>` + txt(x0, yy, y, 'end', col(y)); }
    } else if (mode === 'timeline') {   // a separate radial ruler beside the graph, same scale as the rings
      const x0 = o.rulerX ?? cx - R - (o.rulerGap || 26), rs = o.rulerX !== undefined;
      s += `<line x1="${f(x0)}" y1="${f(cy - rad(2016) + 8)}" x2="${f(x0)}" y2="${f(cy - R - 4)}" stroke="${T.ink2}" stroke-width="1.2"/><path d="M${f(x0 - 4)},${f(cy - R + 2)} L${f(x0)},${f(cy - R - 6)} L${f(x0 + 4)},${f(cy - R + 2)}" fill="none" stroke="${T.ink2}" stroke-width="1.2"/>`;
      if (o.rulerTitle) s += `<text x="${f(x0)}" y="${f(cy - R - 16)}" text-anchor="middle" font-size="${fs * 0.85}" fill="${T.ink2}" font-weight="600">${o.rulerTitle}</text>`;
      if (o.rulerGuide) s += `<line x1="${f(x0 + 38)}" y1="${f(cy - R)}" x2="${f(cx - 6)}" y2="${f(cy - R)}" stroke="${T.ink3}" stroke-width="0.8" stroke-dasharray="1.5 3"/>`;
      // the ruler's centre end: a short dotted guide to the innermost ring says where 2016 sits
      s += `<line x1="${f(x0)}" y1="${f(cy - rad(2016))}" x2="${f(x0 + 4)}" y2="${f(cy - rad(2016))}" stroke="${T.ink2}"/>`;
      for (const y of [...Y, 2020]) { const yy = cy - rad(y); s += `<line x1="${f(rs ? x0 : x0 - 4)}" y1="${f(yy)}" x2="${f(rs ? x0 + 4 : x0)}" y2="${f(yy)}" stroke="${T.ink3}"/>` + txt(rs ? x0 + 7 : x0 - 7, yy, y === 2020 ? '(2020)' : y, rs ? 'start' : 'end', y === 2020 ? T.ink3 : col(y), y === 2020 ? fs * 0.8 : fs, y === 2020 ? 400 : 600); }
    }
    return s;
  }

  function countryLabels(D, G, T, o, present, tier, inR) {
    const { cx, cy, R, rad, band, ang } = G, Y = D.years, mode = o.countryLabels || 'focus';
    if (mode === 'none') return '';
    let s = '';
    const lastYear = c => { const ys = Y.filter(y => ang[y][c] !== undefined && inR(y)); return ys[ys.length - 1]; };
    if (mode === 'all') {               // every country, radial and turned to read left-to-right (interactive page)
      for (const c of present) {
        const y = lastYear(c); if (!y || (y !== 2025 && tier(c) === 3)) continue;
        const th = ang[y][c], [x, yy] = pt(cx, cy, rad(y) + band + 4, th);
        let deg = th * 180 / Math.PI - 90, anchor = 'start';
        if (th > Math.PI) { deg += 180; anchor = 'end'; }
        const t = tier(c), fs = t < 3 ? (o.fsCase || 11) : (o.fs || 8.6);
        s += `<text class="lab${t < 3 ? ' case' : ''}" data-c="${c}" x="${f(x)}" y="${f(yy)}" transform="rotate(${f(deg)} ${f(x)} ${f(yy)})" text-anchor="${anchor}" dominant-baseline="central" font-size="${fs}" fill="${t < 3 ? T[STYLE[c].col] : T.ink3}" font-weight="${t < 3 ? 700 : 400}">${esc(D.countries[c].name)}</text>`;
      }
      return s;
    }
    // 'focus': horizontal names for the seven case countries, outside the circle, with leader lines;
    // labels on each side are pushed apart vertically so they never overlap
    const items = present.filter(c => tier(c) < 3).map(c => {
      const y = lastYear(c); if (!y) return null;
      const th = ang[y][c], [ax, ay] = pt(cx, cy, rad(y), th), [ex, ey] = pt(cx, cy, R + band + 10, th);
      const right = Math.sin(th) >= 0;
      return { c, th, ax, ay, ex, ey, right, ty: ey + (o.labelShift?.[c] || 0) };
    }).filter(Boolean);
    const fs = o.fsCase || 12, gap = fs * 1.35;
    for (const side of [true, false]) {
      const L = items.filter(i => i.right === side).sort((a, b) => a.ty - b.ty);
      for (let i = 1; i < L.length; i++) if (L[i].ty - L[i - 1].ty < gap) L[i].ty = L[i - 1].ty + gap;
    }
    for (const it of items) {
      const st = STYLE[it.c], col = T[st.col], lcol = T.labelBase ? T[st.col.slice(0, 2)] : col, tx = it.ex + (it.right ? 14 : -14);
      s += `<polyline points="${f(it.ax)},${f(it.ay)} ${f(it.ex)},${f(it.ey)} ${f(tx - (it.right ? 4 : -4))},${f(it.ty)}" fill="none" stroke="${col}" stroke-width="0.8" stroke-opacity="0.8"/>`;
      const sw = `<line x1="${f(it.right ? tx : tx - 18)}" y1="${f(it.ty)}" x2="${f(it.right ? tx + 18 : tx)}" y2="${f(it.ty)}" stroke="${col}" stroke-width="${st.w}" ${st.dash ? `stroke-dasharray="${st.dash.split(' ').map(v => v * 0.8).join(' ')}"` : ''}/>`;
      s += sw + `<text class="lab case" data-c="${it.c}" x="${f(tx + (it.right ? 22 : -22))}" y="${f(it.ty)}" text-anchor="${it.right ? 'start' : 'end'}" dominant-baseline="central" font-size="${st.tier === 1 ? fs : fs * 0.88}" font-weight="${st.tier === 1 ? 700 : 600}" fill="${lcol}" ${halo(T, 3)}>${esc(D.countries[it.c].name)}</text>`;
    }
    return s;
  }

  // an annotation that points at a real place in the drawing
  function note(D, G, T, n) {
    const { cx, cy, rad, ang } = G;
    let ax, ay;
    if (n.at === 'pair') { const p1 = pt(cx, cy, rad(n.y), ang[n.y][n.a]), p2 = pt(cx, cy, rad(n.y), ang[n.y][n.b]); ax = (p1[0] + p2[0]) / 2; ay = (p1[1] + p2[1]) / 2; }
    else if (n.at === 'dot') [ax, ay] = pt(cx, cy, rad(n.y), ang[n.y][n.c]);
    else if (n.at === 'com') { const c = D.communities[n.com], [a0, a1] = comArc(D, G, c); [ax, ay] = pt(cx, cy, rad(c.year) + G.band, (a0 + a1) / 2 + (n.da || 0)); }
    else if (n.at === 'band') [ax, ay] = pt(cx, cy, (rad(n.y0) + rad(n.y1)) / 2, n.angle);
    const tx = n.tx, ty = n.ty, fs = n.fs || 11, right = n.anchor !== 'end';
    const lines = Array.isArray(n.text) ? n.text : [n.text];
    let s = `<g class="note" pointer-events="none">`;
    const ex = tx + (right ? -4 : 4);
    s += `<polyline points="${f(ax)},${f(ay)} ${n.elbow ? f(n.elbow[0]) + ',' + f(n.elbow[1]) + ' ' : ''}${f(ex)},${f(ty)}" fill="none" stroke="${T.ink}" stroke-width="1.6" stroke-opacity="0.9"/>`;
    s += `<polyline points="${f(ax)},${f(ay)} ${n.elbow ? f(n.elbow[0]) + ',' + f(n.elbow[1]) + ' ' : ''}${f(ex)},${f(ty)}" fill="none" stroke="${T.bg}" stroke-width="0.6"/>`;
    s += `<circle cx="${f(ax)}" cy="${f(ay)}" r="${n.r || 4.5}" fill="none" stroke="${T.ink}" stroke-width="1.4"/>`;
    lines.forEach((l, i) => {
      const head = i === 0;
      s += `<text x="${f(tx)}" y="${f(ty + i * fs * 1.28)}" text-anchor="${right ? 'start' : 'end'}" dominant-baseline="central" font-size="${head ? fs : fs * 0.9}" font-weight="${head ? 700 : 400}" fill="${head ? T.ink : T.ink2}" ${halo(T, 3.5)}>${l}</text>`;
    });
    return s + `</g>`;
  }

  // legend pieces drawn with the same shapes as the graph
  function arcSwatch(T, stab, mode, id) {
    const w = 46, h = 22, r2 = 60, r1 = 52, cx = w / 2, cy = r2 + 3, a = 0.34;
    const G = { cx, cy };
    const d = sectorPath(G, -a, a, r1, r2);
    const low = stab < 0.5, dashed = mode === 'boundary' && low;
    let s = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><pattern id="hs${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${T.sector}" stroke-width="1" stroke-opacity="0.7"/></pattern></defs>`;
    s += `<path d="${d}" fill="${T.sector}" fill-opacity="${mode === 'hatch' || mode === 'boundary' ? 0.16 : stabOpacity(stab, mode)}" stroke="${T.sector}" stroke-opacity="${dashed ? 0.9 : 0.25}" stroke-width="${dashed ? 1 : 0.6}" ${dashed ? 'stroke-dasharray="2.5 2"' : ''}/>`;
    if (((mode === 'combined' || mode === 'hatch') && low) || (mode === 'hatch' && stab < 0.8)) s += `<path d="${d}" fill="url(#hs${id})"/>`;
    return s + `</svg>`;
  }
  function lineSwatch(T, c, w = 40) {
    const st = STYLE[c];
    return `<svg width="${w}" height="10" viewBox="0 0 ${w} 10"><line x1="1" y1="5" x2="${w - 1}" y2="5" stroke="${T[st.col]}" stroke-width="${st.w}" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''} stroke-linecap="round"/></svg>`;
  }

  /* ================================================================ Graph 02: Statistical Escape */
  // x = z (standardised deviation from the popularity null model), y = Monte Carlo p on a log scale.
  // Benjamini-Hochberg at 5% is a threshold on p, so significance is the region above one horizontal line.
  function escape(D, o = {}) {
    prep(D);
    const T = THEMES[o.theme || 'dark'], W = o.w || 520, H = o.h || 360, id = o.id || '';
    const m = { l: 46, r: 14, t: 16, b: 40, ...(o.margin || {}) };
    const x0 = o.xmin ?? -2.6, x1 = o.xmax ?? 8.2, y1 = o.ymax ?? 4.9;
    const X = v => m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r);
    const Yp = p => H - m.b - (-Math.log10(p)) / y1 * (H - m.t - m.b);
    const fs = o.fs || 10.5, bh = D.escape.bh;
    const show = o.filter || (() => true);
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="esc" role="img" aria-label="Statistical Escape: each directed jury pair placed by its standardised deviation from the popularity null model (x) and its Monte Carlo p-value (y)" font-family="Inter, Arial, sans-serif">`;
    if (o.bgRect) s += `<rect width="${W}" height="${H}" fill="${T.bg}"/>`;
    s += `<g class="zoomable">`;
    // significance region
    const yc = Yp(bh.p_cutoff);
    s += `<rect x="${f(m.l)}" y="${f(m.t)}" width="${f(W - m.l - m.r)}" height="${f(yc - m.t)}" fill="${T.gc}" fill-opacity="0.07"/>`;
    s += `<text x="${W - m.r - 4}" y="${m.t + 12}" text-anchor="end" font-size="${fs * 0.85}" fill="${T.gc}">significant</text>`;
    // axes and grid
    for (const p of [1, 0.1, 0.01, 0.001, 0.0001]) {
      const y = Yp(p);
      s += `<line x1="${m.l}" y1="${f(y)}" x2="${W - m.r}" y2="${f(y)}" stroke="${T.grid}" stroke-width="0.6"/>`;
      s += `<text x="${m.l - 6}" y="${f(y)}" text-anchor="end" dominant-baseline="central" font-size="${fs * 0.88}" fill="${T.ink3}" font-family="IBM Plex Mono, monospace">${p === 1 ? '1' : p}</text>`;
    }
    for (let v = -2; v <= 8; v += 2) {
      const x = X(v);
      s += `<line x1="${f(x)}" y1="${f(H - m.b)}" x2="${f(x)}" y2="${f(H - m.b + 4)}" stroke="${T.ink3}"/>`;
      s += `<text x="${f(x)}" y="${f(H - m.b + 13)}" text-anchor="middle" font-size="${fs * 0.88}" fill="${T.ink3}" font-family="IBM Plex Mono, monospace">${minus(v)}</text>`;
    }
    s += `<line x1="${m.l}" y1="${H - m.b}" x2="${W - m.r}" y2="${H - m.b}" stroke="${T.ink3}" stroke-width="0.8"/>`;
    s += `<line x1="${f(X(0))}" y1="${m.t}" x2="${f(X(0))}" y2="${H - m.b}" stroke="${T.ink2}" stroke-width="1.2"/>`;
    s += `<text x="${f(X(0) - 6)}" y="${f(H - m.b + 28)}" text-anchor="end" font-size="${fs * 0.92}" fill="${T.neg}">← fewer than expected</text>`;
    s += `<text x="${f(X(0) + 6)}" y="${f(H - m.b + 28)}" font-size="${fs * 0.92}" fill="${T.ink2}">more 10s and 12s than expected →</text>`;
    s += `<text x="${W - m.r}" y="${f(H - m.b + 28)}" text-anchor="end" font-size="${fs * 0.92}" fill="${T.ink}" font-family="IBM Plex Mono, monospace">z = (O − μ) / σ</text>`;
    s += `<text transform="translate(${m.l - 34} ${f((m.t + H - m.b) / 2)}) rotate(-90)" text-anchor="middle" font-size="${fs * 0.92}" fill="${T.ink2}">Monte Carlo p-value (log scale)</text>`;
    // the cut-off line
    s += `<line x1="${m.l}" y1="${f(yc)}" x2="${W - m.r}" y2="${f(yc)}" stroke="${T.gc}" stroke-width="1.2" stroke-dasharray="5 3"/>`;
    s += `<text x="${f(o.cutX ? X(o.cutX) : W - m.r)}" y="${f(yc + 12)}" text-anchor="${o.cutX ? 'start' : 'end'}" font-size="${fs * 0.9}" fill="${T.gc}" font-weight="600" ${halo(T)}>FDR 5% cut-off: p ≤ ${D.escape.bh.p_cutoff.toExponential(2).replace('e-4', ' × 10⁻⁴')}</text>`;
    // points: negatives as small open rings, positives as dots; low opacity so stacking reads as density
    const ps = [...D.pairs].sort((a, b) => a.z - b.z);
    const r = o.dot || 2;
    for (const p of ps) {
      if (p.sig) continue;
      const x = X(clamp(p.z, x0, x1)), y = Yp(p.p), vis = show(p) ? 1 : 0.12;
      if (p.z < 0) s += `<circle class="pp" data-p="${p.f}>${p.t}" cx="${f(x)}" cy="${f(y)}" r="${r}" fill="none" stroke="${T.neg}" stroke-width="0.7" stroke-opacity="${f(0.5 * vis, 2)}"/>`;
      else s += `<circle class="pp" data-p="${p.f}>${p.t}" cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${T.pos}" fill-opacity="${f(0.42 * vis, 2)}"/>`;
    }
    for (const p of ps.filter(p => p.sig)) {
      const x = X(p.z), y = Yp(p.p), k = STYLE[p.f]?.col || 'gc';
      s += `<circle class="pp sig" data-p="${p.f}>${p.t}" cx="${f(x)}" cy="${f(y)}" r="${r * 2.6}" fill="${T[k]}" stroke="${T.ink}" stroke-width="1.6"/>`;
    }
    for (const L of (o.labels || [])) {
      const p = D.pairIndex[L.p]; if (!p) continue;
      const x = X(p.z), y = Yp(p.p), tx = x + (L.dx || 0), ty = y + (L.dy || 0);
      const col = p.sig ? T[STYLE[p.f]?.col || 'gc'] : T.ink;
      if (!p.sig) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${r * 2.4}" fill="none" stroke="${T.ink}" stroke-width="1.2" stroke-dasharray="2 1.5"/>`;
      s += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(tx)}" y2="${f(ty)}" stroke="${T.ink2}" stroke-width="0.7"/>`;
      (Array.isArray(L.text) ? L.text : [L.text]).forEach((t, i) => {
        s += `<text x="${f(tx + (L.anchor === 'end' ? -3 : 3))}" y="${f(ty + i * fs * 1.2)}" text-anchor="${L.anchor || 'start'}" dominant-baseline="central" font-size="${i && !L.allBold ? fs * 0.88 : fs}" font-weight="${i && !L.allBold ? 400 : 700}" fill="${i && !L.allBold ? T.ink2 : col}" ${halo(T, 3.5)}>${t}</text>`;
      });
    }
    for (const N of (o.notes || [])) s += `<text x="${f(N.x)}" y="${f(N.y)}" text-anchor="${N.anchor || 'start'}" font-size="${N.fs || fs * 0.9}" fill="${N.col ? T[N.col] : T.ink2}" font-weight="${N.fw || 400}" ${halo(T)}>${N.text}</text>`;
    s += `</g></svg>`;
    return s;
  }

  // Monte Carlo inset: the real simulated distribution of one pair
  function nullHist(D, p, o = {}) {
    const T = THEMES[o.theme || 'dark'], W = o.w || 260, H = o.h || 130, fs = o.fs || 10;
    const m = { l: 8, r: 8, t: 34, b: 20 };
    const h = [...p.h]; while (h.length <= p.o) h.push(0);
    const n = h.reduce((a, b) => a + b, 0), mx = Math.max(...h);
    const bw = (W - m.l - m.r) / h.length, col = T[STYLE[p.f]?.col || 'ink'];
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="hist" role="img" aria-label="Simulated null distribution of ${esc(p.f)} to ${esc(p.t)}" font-family="Inter, Arial, sans-serif">`;
    h.forEach((c, k) => {
      const bh = (H - m.t - m.b) * c / mx, x = m.l + k * bw;
      s += `<rect x="${f(x + 2)}" y="${f(H - m.b - bh)}" width="${f(bw - 4)}" height="${f(Math.max(bh, c ? 0.8 : 0))}" fill="${k === p.o ? col : T.node}"/>`;
      s += `<text x="${f(x + bw / 2)}" y="${f(H - m.b - bh - 3)}" text-anchor="middle" font-size="${fs * 0.8}" fill="${T.ink3}" font-family="IBM Plex Mono, monospace">${c.toLocaleString('en')}</text>`;
      s += `<text x="${f(x + bw / 2)}" y="${H - m.b + 12}" text-anchor="middle" font-size="${fs * 0.9}" fill="${k === p.o ? col : T.ink2}" font-weight="${k === p.o ? 700 : 400}" font-family="IBM Plex Mono, monospace">${k}</text>`;
    });
    const ox = m.l + (p.o + 0.5) * bw, mux = m.l + (p.mu + 0.5) * bw;
    s += `<line x1="${f(mux)}" y1="${m.t - 4}" x2="${f(mux)}" y2="${H - m.b}" stroke="${T.sw}" stroke-width="1.4" stroke-dasharray="3 2"/>`;
    s += `<text x="${f(mux + 4)}" y="${m.t - 2}" font-size="${fs}" fill="${T.sw}" font-weight="600">expected ${f(p.mu, 2)}</text>`;
    s += `<line x1="${f(ox)}" y1="${m.t - 4}" x2="${f(ox)}" y2="${H - m.b}" stroke="${col}" stroke-width="2"/>`;
    s += `<text x="${f(ox + 4 > W - 70 ? ox - 4 : ox + 4)}" y="${m.t - 16}" text-anchor="${ox + 4 > W - 70 ? 'end' : 'start'}" font-size="${fs * 1.1}" fill="${col}" font-weight="700">observed ${p.o}</text>`;
    return s + `</svg>`;
  }

  /* ================================================================ Graph 03: The Gravity Filter, two states */
  // Same node coordinates and sizes in both states. 'observed': every directed pair with at least one
  // 10 or 12 (2016-2025), drawn in three strengths; 'sig': only the pairs significant after FDR.
  function gravity2(D, o = {}) {
    prep(D);
    const T = THEMES[o.theme || 'dark'], W = o.w || 400, H = o.h || 380, pad = o.pad || 22, id = o.id || '';
    const mode = o.mode || 'observed';
    const nodes = Object.keys(D.countries).filter(c => D.countries[c].xy);
    const X = c => pad + D.countries[c].xy[0] * (W - 2 * pad), Y = c => pad + (1 - D.countries[c].xy[1]) * (H - 2 * pad);
    const vmax = Math.max(...nodes.map(c => D.countries[c].pop || 0));
    const nr = c => (o.rmin || 2) + (o.rmax || 11) * Math.sqrt((D.countries[c].pop || 0) / vmax);
    const caseOf = p => STYLE[p.f] && STYLE[p.t] && STYLE[p.f].col.slice(0, 2) === STYLE[p.t].col.slice(0, 2) && STYLE[p.f].tier === 1 ? STYLE[p.f].col.slice(0, 2) : null;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="grav" role="img" aria-label="Gravity Filter, ${mode === 'sig' ? 'significant pairs only' : 'observed top votes'}" font-family="Inter, Arial, sans-serif">`;
    if (o.bgRect) s += `<rect width="${W}" height="${H}" fill="${T.bg}"/>`;
    s += `<defs>`;
    for (const [k, col] of [['w', T.pos], ['m', T.ink3], ['gc', T.gc], ['si', T.si], ['sw', T.sw]])
      s += `<marker id="g${id}${k}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="${mode === 'sig' ? 4.2 : 3.4}" markerHeight="${mode === 'sig' ? 4.2 : 3.4}" orient="auto" markerUnits="strokeWidth"><path d="M0,0.6L8,4L0,7.4Z" fill="${col}"/></marker>`;
    s += `</defs><g class="zoomable">`;
    const edge = (p, curve) => {
      const x1 = X(p.f), y1 = Y(p.f), x2 = X(p.t), y2 = Y(p.t);
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
      const sx = x1 + dx / L * (nr(p.f) + 1.5), sy = y1 + dy / L * (nr(p.f) + 1.5), ex = x2 - dx / L * (nr(p.t) + 2.5), ey = y2 - dy / L * (nr(p.t) + 2.5);
      const mx = (sx + ex) / 2 - dy / L * L * curve, my = (sy + ey) / 2 + dx / L * L * curve;
      return { d: `M${f(sx)},${f(sy)}Q${f(mx)},${f(my)} ${f(ex)},${f(ey)}`, mx, my };
    };
    if (mode === 'observed') {
      const ps = D.pairs.filter(p => p.o > 0).sort((a, b) => a.o - b.o);
      for (const p of ps) {
        const kc = caseOf(p), toSE = p.t === 'SE' && o.hub !== false;
        let col = T.pos, op, w, mk = '';
        if (p.o >= 3) { op = 0.85; w = 0.6 + p.o * 0.42; mk = 'w'; }
        else if (p.o === 2) { op = 0.36; w = 0.9; }
        else { op = 0.13; w = 0.6; }
        if (toSE) { col = T.sw; op = Math.max(op, p.o >= 2 ? 0.95 : 0.55); mk = p.o >= 2 ? 'sw' : ''; }
        if (kc) { col = T[kc]; op = 1; mk = kc; }
        s += `<path class="ed" data-p="${p.f}>${p.t}" d="${edge(p, 0.12).d}" fill="none" stroke="${col}" stroke-width="${f(w, 2)}" stroke-opacity="${op}" ${mk ? `marker-end="url(#g${id}${mk})"` : ''}/>`;
      }
    } else {
      for (const p of D.pairs.filter(p => p.sig)) {
        const kc = caseOf(p) || 'gc', e = edge(p, 0.28);
        s += `<path d="${e.d}" fill="none" stroke="${T.bg}" stroke-width="7" stroke-opacity="0.8"/>`;
        s += `<path class="ed" data-p="${p.f}>${p.t}" d="${e.d}" fill="none" stroke="${T[kc]}" stroke-width="3.4" marker-end="url(#g${id}${kc})"/>`;
      }
    }
    const named = new Set(o.named || ['GR', 'CY', 'SM', 'IT', 'SE']);
    for (const c of nodes) {
      const st = STYLE[c], k = st && st.tier === 1 ? st.col.slice(0, 2) : c === 'SE' ? 'sw' : null;
      const fill = mode === 'sig' && !named.has(c) ? T.node : k ? T[k] : T.node;
      s += `<circle class="nd" data-c="${c}" cx="${f(X(c))}" cy="${f(Y(c))}" r="${f(nr(c), 2)}" fill="${fill}" fill-opacity="${k ? 0.95 : 0.7}" stroke="${T.bg}" stroke-width="1"/>`;
    }
    for (const c of nodes) {
      if (!named.has(c) && o.labels !== 'all') continue;
      const st = STYLE[c], k = st && st.tier === 1 ? st.col.slice(0, 2) : c === 'SE' ? 'sw' : null;
      const off = (o.labelOff || {})[c] || [0, 0], big = named.has(c);
      const txt = big ? D.countries[c].name : c;
      s += `<text class="nl" data-c="${c}" x="${f(X(c) + off[0])}" y="${f(Y(c) - nr(c) - 4 + off[1])}" text-anchor="${off[2] || 'middle'}" font-size="${big ? (o.fsNode || 11) : (o.fsNode || 11) * 0.72}" fill="${k ? T[k] : T.ink3}" font-weight="${big ? 700 : 400}" ${halo(T, 3)}>${esc(txt)}</text>`;
    }
    for (const N of (o.notes || [])) {
      const lines = Array.isArray(N.text) ? N.text : [N.text];
      if (N.to) s += `<line x1="${f(N.x)}" y1="${f(N.y)}" x2="${f(X(N.to) + (N.dx || 0))}" y2="${f(Y(N.to) + (N.dy || 0))}" stroke="${T.ink2}" stroke-width="0.8"/>`;
      lines.forEach((t, i) => { s += `<text x="${f(N.x)}" y="${f(N.y + (N.below ? 10 : 0) + i * (N.fs || 10) * 1.25)}" text-anchor="${N.anchor || 'start'}" font-size="${N.fs || 10}" fill="${i ? T.ink2 : (N.col ? T[N.col] : T.ink)}" font-weight="${i ? 400 : 700}" ${halo(T)}>${t}</text>`; });
    }
    s += `</g></svg>`;
    return s;
  }


  // magnified detail of one or two nodes: positions are the panel's own, scaled by k about their midpoint
  function gravityZoom(D, o = {}) {
    prep(D);
    const T = THEMES[o.theme || 'dark'], W = o.w || 226, H = o.h || 270, pad = o.pad || 16, Z = o.size || 92, k = o.k || 3, id = o.id || 'z';
    const X = c => pad + D.countries[c].xy[0] * (W - 2 * pad), Y = c => pad + (1 - D.countries[c].xy[1]) * (H - 2 * pad);
    const vmax = Math.max(...Object.values(D.countries).filter(c => c.xy).map(c => c.pop || 0));
    const nr = c => Math.max(9, ((o.rmin || 2) + (o.rmax || 10) * Math.sqrt((D.countries[c].pop || 0) / vmax)) * (o.kr || 1.4));
    const [a, b] = o.pair, mx = (X(a) + X(b)) / 2, my = (Y(a) + Y(b)) / 2;
    const P = c => [Z / 2 + (X(c) - mx) * k, Z / 2 + (Y(c) - my) * k];
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Z} ${Z}" width="${Z}" height="${Z}" font-family="Inter, Arial, sans-serif"><defs><clipPath id="zc${id}"><circle cx="${Z / 2}" cy="${Z / 2}" r="${Z / 2 - 1}"/></clipPath>`;
    for (const kk of ['gc', 'si']) s += `<marker id="zm${id}${kk}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="3.2" markerHeight="3.2" orient="auto" markerUnits="strokeWidth"><path d="M0,0.6L8,4L0,7.4Z" fill="${T[kk]}"/></marker>`;
    s += `</defs><circle cx="${Z / 2}" cy="${Z / 2}" r="${Z / 2 - 1}" fill="${T.bg}" stroke="${T.ink3}" stroke-width="1"/><g clip-path="url(#zc${id})">`;
    for (const p of D.pairs.filter(p => p.sig && [a, b].includes(p.f) && [a, b].includes(p.t))) {
      const [x1, y1] = P(p.f), [x2, y2] = P(p.t), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
      const sx = x1 + dx / L * (nr(p.f) + 2), sy = y1 + dy / L * (nr(p.f) + 2), ex = x2 - dx / L * (nr(p.t) + 3), ey = y2 - dy / L * (nr(p.t) + 3);
      const c = 0.35, qx = (sx + ex) / 2 - dy / L * L * c, qy = (sy + ey) / 2 + dx / L * L * c;
      const kk = STYLE[p.f].col.slice(0, 2);
      s += `<path d="M${f(sx)},${f(sy)}Q${f(qx)},${f(qy)} ${f(ex)},${f(ey)}" fill="none" stroke="${T[kk]}" stroke-width="3" marker-end="url(#zm${id}${kk})"/>`;
    }
    for (const c of [a, b]) { const [x, y] = P(c), kk = STYLE[c].col.slice(0, 2); s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(nr(c))}" fill="${T[kk]}" fill-opacity="0.95"/><text x="${f(x)}" y="${f(y)}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="700" fill="${T.bg}">${c}</text>`; }
    return s + `</g></svg>`;
  }

  return { gravityZoom, THEMES, STYLE, prep, facts, co, sameCom, stabClass, orbits, orbitGeom, arcSwatch, lineSwatch, stabOpacity, escape, nullHist, gravity2, esc, f, minus };
})();
if (typeof module !== 'undefined') module.exports = V21;
