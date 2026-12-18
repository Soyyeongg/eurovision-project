// node visualization/v2.0/export_svgs.js  -> standalone SVGs of the three graphs, drawn by orbits.js from data.json
const fs = require('fs'), path = require('path');
const V2 = require('./orbits.js');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'data.json')));
const wrap = (svg, extra = '') => svg.replace(/^<svg ([^>]*)>/, (m, a) => `<svg ${a} font-family="Inter, Arial, sans-serif"><rect x="-10%" y="-10%" width="120%" height="120%" fill="#0D1522"/>${extra}`);
const out = (n, s) => fs.writeFileSync(path.join(__dirname, n), '<?xml version="1.0" encoding="UTF-8"?>\n' + s);
out('g01_alliance_orbits.svg', wrap(V2.orbits(D, { size: 900, id: 'x' })));
const labels = [{ p: 'GR>CY', text: 'Greece → Cyprus', dx: 14, dy: -10 }, { p: 'CY>GR', text: 'Cyprus → Greece', dx: 14, dy: 10 }, { p: 'SM>IT', text: 'San Marino → Italy', dx: 12, dy: -10 }, { p: 'ME>RS', text: 'Montenegro → Serbia (n.s.)', dx: 10, dy: 12 }];
out('g02_beyond_the_gravity.svg', wrap(V2.anomaly(D, { size: 700, labels, fsSrc: 9, fsLab: 11, regionPad: 40 })));
// Graph 03: the four states side by side on the same coordinates
const W = 560, H = 440, modes = [['observed', 'Observed'], ['expected', 'Expected under popularity'], ['residual', 'Observed − expected'], ['sig', 'Significant after FDR 5%']];
let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * 2} ${H * 2 + 40}">`;
modes.forEach(([m, t], i) => {
  const x = (i % 2) * W, y = Math.floor(i / 2) * (H + 20);
  const inner = V2.gravity(D, { w: W, h: H, mode: m, id: m, rmax: 13, fsNode: 9, wscale: m === 'sig' ? 1 : 0.8, arrow: 3.5 });
  g += `<g transform="translate(${x},${y + 20})">${inner.replace(/^<svg [^>]*>/, '').replace(/<\/svg>$/, '')}</g><text x="${x + 12}" y="${y + 18}" fill="#F4F1EA" font-size="15" font-weight="600">${t}</text>`;
});
out('g03_gravity_filter.svg', wrap(g + '</svg>'));
console.log('ok');
