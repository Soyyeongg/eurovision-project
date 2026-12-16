// Writes the three Version 2.1 graphs as standalone SVG files, with the poster's options.
// Run from visualization/v2.1:  node export_svgs.js
const fs = require('fs');
const V21 = require('./orbits21.js');
const D = V21.prep(JSON.parse(fs.readFileSync('data.json', 'utf8')));
const F = V21.facts(D), f = V21.f, pct = v => Math.round(v * 100) + '%';
const smit16 = D.communities.find(k => k.year === 2016 && k.members.includes('SM'));
const font = s => s.replace('<svg ', '<svg font-family="Inter, Arial, sans-serif" ');
fs.writeFileSync('g01_alliance_orbits.svg', V21.orbits(D, {
  size: 780, width: 780, height: 740, cx: 378, cy: 384, rfrac: 0.352, id: 'p', bgRect: true, yearLabels: 'timeline', rulerX: 26, rulerGuide: true, labelShift: { CY: 34, DE: 30 }, fsYear: 11.5, fsCase: 13,
  centre: { big: f(F.conAri, 2), lines: ['mean ARI between', 'consecutive contests', `within one contest: ${f(F.runAri, 2)}`], fsBig: 40, fs: 11 },
  notes: [
    { at: 'pair', y: 2019, a: 'GR', b: 'CY', text: ['Persistent co-membership', 'Greece and Cyprus share a community', `in ${F.grcy[0]} of ${F.grcy[1]} contests`], tx: 40, ty: 600, elbow: [110, 560] },
    { at: 'dot', y: 2022, c: 'GR', text: ['Temporary separation', 'Greece leaves Cyprus’ community', 'in 2022 and 2023'], tx: 560, ty: 112, elbow: [540, 112] },
    { at: 'com', com: smit16.id, text: ['Uncertain community', '2016: San Marino and Italy together', `in only ${pct(F.smitCo[0][1])} of 100 runs`], tx: 40, ty: 680, elbow: [240, 650] },
    { at: 'band', y0: 2021, y1: 2022, angle: 2.25, text: ['Community reshuffling', `2021 → 2022: ARI ${V21.minus(+f(D.ariMap[2021].ari, 2))},`, 'no more alike than chance'], tx: 590, ty: 690 },
  ] }));
const me = D.pairIndex['ME>RS'];
fs.writeFileSync('g02_statistical_escape.svg', V21.escape(D, { w: 510, h: 388, fs: 11, dot: 2.1, ymax: 4.75, cutX: -2.4, bgRect: true, margin: { l: 50, r: 10, t: 8, b: 44 },
  labels: [
    { p: 'GR>CY', text: ['Greece → Cyprus', 'Cyprus → Greece'], allBold: true, dx: -4, dy: -30, anchor: 'end' },
    { p: 'SM>IT', text: 'San Marino → Italy', dx: -10, dy: 24, anchor: 'end' },
    { p: 'ME>RS', text: ['Montenegro → Serbia', `far out (z = ${f(me.z, 2)}) but only`, `${me.o} of ${me.n} finals: q = ${f(me.q, 2)}`], dx: -14, dy: 40, anchor: 'end' },
  ],
  notes: [{ x: 300, y: 334, text: `${D.escape.zero_top_votes} pairs never gave a top vote (p = 1)`, col: 'ink3' }] }));
// Graph 03: both states side by side in one file, same coordinates
const off = { GR: [9, -1, 'start'], CY: [-7, -1, 'end'], SM: [6, 26, 'start'], IT: [-9, -2, 'end'], SE: [0, 0] };
const o = { w: 300, h: 340, pad: 18, rmax: 11, fsNode: 12, labelOff: off };
const inner = s => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const T = V21.THEMES.dark;
let g3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 380" font-family="Inter, Arial, sans-serif"><rect width="720" height="380" fill="${T.bg}"/>`;
g3 += `<text x="10" y="20" font-size="14" font-weight="700" fill="${T.ink}">Observed voting · ${F.observedEdges} pairs</text><text x="420" y="20" font-size="14" font-weight="700" fill="${T.ink}">Beyond popularity · ${D.meta.significant} pairs</text>`;
g3 += `<g transform="translate(0 32)">${inner(V21.gravity2(D, { ...o, mode: 'observed', id: 'o' }))}</g>`;
g3 += `<g transform="translate(420 32)">${inner(V21.gravity2(D, { ...o, mode: 'sig', id: 's' }))}</g>`;
g3 += `<g text-anchor="middle" fill="${T.ink2}" font-size="11"><text x="360" y="170" font-size="26" fill="${T.ink}">→</text><text x="360" y="192" font-weight="700" fill="${T.ink}">Account for popularity</text><text x="360" y="208" font-family="IBM Plex Mono, monospace">R = O − E</text><text x="360" y="226" font-weight="700" fill="${T.ink}">+ test significance</text><text x="360" y="242">Monte Carlo p, FDR 5%</text></g></svg>`;
fs.writeFileSync('g03_gravity_filter.svg', g3);
console.log('written');
