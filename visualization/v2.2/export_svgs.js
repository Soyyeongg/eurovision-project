// Writes the Version 2.2 graphs as standalone SVG files with the poster's options (light theme;
// pass "dark" for the dark alternative). Run from visualization/v2.2:  node export_svgs.js [dark]
const fs = require('fs');
const V = require('./orbits22.js');
const theme = process.argv[2] === 'dark' ? 'dark' : 'light', sfx = theme === 'dark' ? '_dark' : '';
const D = V.prep(JSON.parse(fs.readFileSync('data.json', 'utf8')));
const F = V.facts(D), f = V.f, T = V.THEMES[theme];
const inner = s => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

// Graph 01, as on the poster
const cx = 362, cy = 318;
const g1 = V.orbits(D, {
  theme, size: 600, width: 742, height: 590, cx, cy, rfrac: 0.405, id: 'p', bgRect: true,
  uncertainty: 'v22', separation: { fill: 0.6, strokeOp: 0.75, strokeW: 0.8 }, bgOpacity: 0.32, bgWidth: 0.7,
  yearLabels: 'ring', yearSmooth: 10, yearPreferW: 0, fsYear: 12, yearAvoid: [{ x0: cx - 92, x1: cx + 92, y0: cy - 36, y1: cy + 36 }],
  countryLabels: 'pairs', fsCase: 13.5, dotR1: 3.6, dotR2: 2.2, dotStroke: 1.2,
  centre: { big: f(F.conAri, 2), lines: ['Between-contest ARI', `same contest, two runs: ${f(F.runAri, 2)}`], fsBig: 44, fs: 12, fsLines: [12.5, 11] },
});
fs.writeFileSync(`g01_alliance_orbits${sfx}.svg`, g1);

// Community persistence strip
const st = V.strip(D, { theme, labelW: 150, cellW: 54, cellH: 27, top: 17, fs: 12, sumW: 120 });
const m = st.match(/viewBox="0 0 (\S+) (\S+)"/), sw = +m[1], sh = +m[2];
fs.writeFileSync(`g01b_persistence_strip${sfx}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sw + 20} ${sh + 20}" font-family="Inter, Arial, sans-serif"><rect width="${sw + 20}" height="${sh + 20}" fill="${T.bg}"/><g transform="translate(10 10)">${inner(st)}</g></svg>`);

// Graph 02
const me = D.pairIndex['ME>RS'], W2 = 517, H2 = 300;
fs.writeFileSync(`g02_statistical_escape${sfx}.svg`, V.escape(D, { theme, w: W2, h: H2, fs: 11, dot: 2.3, sigR: 4.6, ymax: 5.05, cutX: -2.45, bgRect: true,
  axisTitles: true, sigTextLeft: true, yTitle: 62, posOp: 0.62, negOp: 0.7, negW: 0.8, margin: { l: 84, r: 10, t: 4, b: 54 }, sigText: 'significant after FDR',
  cutText: `FDR 5% threshold: p ≤ ${D.escape.bh.p_cutoff.toExponential(2).replace('e-4', ' × 10⁻⁴')}`,
  labels: [
    { p: 'CY>GR', text: 'Cyprus → Greece', dx: -6, dy: -20, anchor: 'end' },
    { p: 'GR>CY', text: 'Greece → Cyprus', dx: -4, dy: 30, anchor: 'end' },
    { p: 'SM>IT', text: 'San Marino → Italy', dx: -44, dy: -20, anchor: 'end' },
    { p: 'ME>RS', text: ['Montenegro → Serbia', `z = ${f(me.z, 2)}, but ${me.o} of ${me.n} finals: q = ${f(me.q, 2)}.`, 'Large deviation does not necessarily', 'mean strong statistical evidence.'], dx: -150, dy: -8, anchor: 'end' },
  ],
  notes: [{ x: W2 - 12, y: H2 - 62, text: `← ${D.escape.zero_top_votes} pairs never gave a top vote (p = 1)`, anchor: 'end', col: 'ink3' }] }));

// Graph 03: both states, the two steps between them, and the magnified-detail schematic
const off = { GR: [9, -1, 'start'], CY: [-7, -1, 'end'], SM: [-2, 30, 'end'], IT: [-9, -2, 'end'], SE: [0, 0] };
const o = { theme, w: 300, h: 320, pad: 18, rmax: 11, fsNode: 12, labelOff: off };
let g3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 500" font-family="Inter, Arial, sans-serif"><rect width="740" height="500" fill="${T.bg}"/>`;
g3 += `<text x="10" y="20" font-size="14" font-weight="700" fill="${T.ink}">Observed voting · ${F.observedEdges} pairs</text><text x="440" y="20" font-size="14" font-weight="700" fill="${T.ink}">Beyond popularity · ${D.meta.significant} significant</text>`;
g3 += `<g transform="translate(0 30)">${inner(V.gravity2(D, { ...o, mode: 'observed', id: 'o' }))}</g>`;
g3 += `<g transform="translate(440 30)">${inner(V.gravity2(D, { ...o, mode: 'sig', id: 's', arrow: 4.6, outline: ['SE'] }))}</g>`;
g3 += `<g text-anchor="middle" fill="${T.ink2}" font-size="11"><text x="370" y="130" font-weight="700" fill="${T.ink}">① Account for popularity</text><text x="370" y="147" font-family="IBM Plex Mono, monospace" fill="${T.ink}">R = O − E</text><text x="370" y="172" font-size="18" fill="${T.ink}">↓</text><text x="370" y="196" font-weight="700" fill="${T.ink}">② Test statistical significance</text><text x="370" y="212">Monte Carlo + FDR 5%</text><text x="370" y="240" font-size="22" fill="${T.ink}">→</text></g>`;
g3 += `<text x="10" y="378" font-size="12.5" font-weight="700" fill="${T.ink}">Significant relationships — magnified detail <tspan font-weight="400" fill="${T.ink2}">· schematic, not the layout</tspan></text>`;
g3 += `<g transform="translate(20 388)">${inner(V.schematic(D, { theme, pair: ['GR', 'CY'], w: 260, h: 90, id: 'a' }))}</g><g transform="translate(400 388)">${inner(V.schematic(D, { theme, pair: ['SM', 'IT'], w: 260, h: 90, id: 'b' }))}</g>`;
g3 += `<text x="150" y="494" text-anchor="middle" font-size="11.5" fill="${T.gc}" font-weight="700">Greece ↔ Cyprus <tspan fill="${T.ink2}" font-weight="400">— 2 significant directions</tspan></text><text x="530" y="494" text-anchor="middle" font-size="11.5" fill="${T.si}" font-weight="700">San Marino → Italy <tspan fill="${T.ink2}" font-weight="400">— 1 significant direction</tspan></text></svg>`;
fs.writeFileSync(`g03_gravity_filter${sfx}.svg`, g3);
console.log('written', theme);
