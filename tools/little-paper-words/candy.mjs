// Draws the four Little Paper Words candies and the jar as SVG symbols, with a slightly unsteady pen
// and the color printed a touch off the ink. Prints the symbols that sit in little-paper-words/index.html.
//   node tools/little-paper-words/candy.mjs
let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const wob = (n) => (rand() - 0.5) * 2 * n;
const f = (n) => Math.round(n * 10) / 10;
const pts = (list, w) => list.map(([x, y]) => [x + wob(w), y + wob(w)]);

// A smooth line through points.
function curve(list, { closed = false, w = 0.45 } = {}) {
  const p = pts(list, w);
  const at = (i) => (closed ? p[(i + p.length) % p.length] : p[Math.max(0, Math.min(p.length - 1, i))]);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < p.length - (closed ? 0 : 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
const oval = (cx, cy, rx, ry, n = 12, pow = 1) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 2 * Math.PI;
  const s = (v) => Math.sign(v) * Math.abs(v) ** pow;
  return [cx + rx * s(Math.cos(a)), cy + ry * s(Math.sin(a))];
});
const fill = (d, color) => `<path fill="${color}" d="${d}"/>`;
const line = (d, w = 2.1) => `<path stroke-width="${w}" d="${d}"/>`;

// A twisted wrapper end: pinched at x, fanned out to the side.
function fan(x, dir, len = 23, half = 17) {
  const X = (n) => x + dir * n;
  const edge = [[X(len - 2), 40 - half], [X(len - 5), 40 - half * 0.55], [X(len + 1), 40 - half * 0.2], [X(len - 4), 40 + half * 0.15], [X(len), 40 + half * 0.55], [X(len - 3), 40 + half]];
  const zig = pts(edge, 0.6).map(([a, b]) => `L${f(a)} ${f(b)}`).join('');
  const d = `M${f(X(0))} 36Q${f(X(len * 0.4))} 34 ${zig.slice(1)}Q${f(X(len * 0.4))} 46 ${f(X(0))} 44Z`;
  const pleats = [-0.55, 0, 0.5].map((k) => line(curve([[X(4), 40 + k * 5], [X(len * 0.45), 40 + k * half * 0.6], [X(len - 8), 40 + k * half]], { w: 0.3 }), 1.3));
  return { d, ink: line(d) + pleats.join('') };
}
const symbol = (id, color, ink, tilt) => `<symbol id="${id}" viewBox="0 0 120 80"><g transform="rotate(${tilt} 60 40)"><g class="tint" transform="translate(1.5 1.2)">${color}</g><g class="ink">${ink}</g></g></symbol>`;

function peppermint() {
  const L = fan(39, -1), R = fan(81, 1);
  let swirl = '';
  let lines = '';
  for (let i = 0; i < 6; i++) {
    const at = (r, a) => { const t = a + r * 0.028; return [60 + r * Math.cos(t), 40 + r * Math.sin(t)]; };
    const a = (i / 6) * 2 * Math.PI, b = a + Math.PI / 6;
    const out = [0, 7, 14, 22].map((r) => at(r, a));
    const home = [22, 14, 7, 0].map((r) => at(r, b));
    const mid = at(22, (a + b) / 2);
    swirl += fill(`${curve(out, { w: 0 })}L${f(mid[0])} ${f(mid[1])}${curve(home, { w: 0 }).replace('M', 'L')}Z`, '#c8424c');
    lines += line(curve(out.slice(1), { w: 0.4 }), 1.2);
  }
  const ring = curve(oval(60, 40, 22, 22), { closed: true });
  return symbol('candy-0', fill(L.d, '#f3d5d3') + fill(R.d, '#f3d5d3') + fill(ring, '#fffaf0') + swirl, L.ink + R.ink + line(ring, 2.4) + lines, -14);
}
function wrapped() {
  const L = fan(35, -1), R = fan(85, 1);
  const body = curve(oval(60, 40, 26, 18.5, 12, 0.85), { closed: true });
  const rib = (k) => curve([[36, 40 + k * 4], [48, 40 + k * 14], [60, 40 + k * 16], [72, 40 + k * 14], [84, 40 + k * 4]], { w: 0.4 });
  const band = `${curve([[36, 38], [48, 34], [60, 33], [72, 34], [84, 38]], { w: 0 })}L84 42${curve([[84, 42], [72, 46], [60, 47], [48, 46], [36, 42]], { w: 0 }).replace('M', 'L')}Z`;
  return symbol('candy-1', fill(L.d, '#8fb27c') + fill(R.d, '#8fb27c') + fill(body, '#4d8a55') + fill(band, '#dfe6b8'), L.ink + R.ink + line(body, 2.4) + line(rib(-0.45), 1.3) + line(rib(0.45), 1.3) + line(curve([[45, 28], [52, 25.5], [59, 25]]), 1.3), 12);
}
function fruit() {
  const L = fan(39, -1, 21, 15), R = fan(81, 1, 21, 15);
  const body = curve(oval(60, 40, 22.5, 20.5, 12, 0.62), { closed: true });
  const label = curve(oval(60, 40, 14.5, 13.5), { closed: true });
  const one = curve(oval(55.5, 43, 5.6, 5.6, 8), { closed: true, w: 0.25 });
  const two = curve(oval(65, 43.5, 5.2, 5.2, 8), { closed: true, w: 0.25 });
  const leaf = 'M59.5 37Q61 30.5 69 31.500Q67.5 37.5 59.5 37Z';
  return symbol('candy-2', fill(L.d, '#9dbcd6') + fill(R.d, '#9dbcd6') + fill(body, '#3f77a8') + fill(label, '#fbf3df') + fill(one, '#3f77a8') + fill(two, '#5f93bf') + fill(leaf, '#5f9a5c'), L.ink + R.ink + line(body, 2.4) + line(label, 1.3) + line(one, 1.5) + line(two, 1.5) + line(leaf, 1.4), -8);
}
function rope() {
  // Drawn back to front, so each lobe's ink is covered by the next lobe's color.
  const n = 7;
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = 17 + i * 14;
    const lobe = curve([[x - 8, 49], [x - 5, 34], [x + 5, 27.5], [x + 11, 33], [x + 7, 47], [x - 2, 53]], { closed: true, w: 0.6 });
    const shine = curve([[x, 45], [x + 2, 38], [x + 5.5, 33.5]], { w: 0.3 });
    out += `<path class="base" d="${lobe}"/><path class="tint" fill="${i % 2 ? '#f6cdd0' : '#dc6f86'}" transform="translate(1.2 1)" d="${lobe}"/><g class="ink">${line(lobe, 2.2)}${line(shine, 1.1)}</g>`;
  }
  return `<symbol id="candy-3" viewBox="0 0 120 80"><g transform="rotate(-16 60 40)">${out}</g></symbol>`;
}
function jar() {
  const glass = curve([[27, 40], [18, 52], [16, 70], [16, 100], [17, 128], [26, 140], [60, 143], [94, 140], [103, 128], [104, 100], [104, 70], [102, 52], [93, 40]], { w: 0.5 });
  const rim = curve(oval(60, 36, 36, 6.5), { closed: true, w: 0.4 });
  const shine = line(curve([[25, 62], [23.5, 82], [24.5, 104]]), 1.6) + line(curve([[25.5, 112], [27, 120]]), 1.6);
  return `<symbol id="jar" viewBox="0 0 120 150"><g class="ink">${line(glass, 2.4)}${line(rim, 2.2)}${line(curve([[25, 41.5], [40, 47], [60, 48.5], [80, 47], [95, 41.5]]), 1.5)}${shine}</g></symbol>`;
}
function lid() {
  const dome = curve([[23, 33], [26, 23], [42, 16], [60, 14.5], [78, 16], [94, 23], [97, 33]], { w: 0.4 });
  const base = curve([[97, 33], [80, 38.5], [60, 40], [40, 38.5], [23, 33]], { w: 0.4 }).replace('M', 'L');
  const knob = curve(oval(60, 9, 7.5, 6.5, 8), { closed: true, w: 0.3 });
  return `<symbol id="lid" viewBox="0 0 120 150"><g class="tint" transform="translate(1.5 1.2)">${fill(`${dome}${base}Z`, '#c8424c')}${fill(knob, '#c8424c')}</g><g class="ink">${line(`${dome}${base}Z`, 2.4)}${line(knob, 2.2)}${line(curve([[34, 25], [46, 21.5], [58, 20.5]]), 1.4)}</g></symbol>`;
}
const tick = (id, d) => `<symbol id="${id}" viewBox="0 0 20 20"><path d="${d}"/></symbol>`;
console.log([peppermint(), wrapped(), fruit(), rope(), jar(), lid(),
  tick('tick-0', 'M3.5 11.200C5 12.3 6.6 14 7.7 16.3 9.8 11 12.7 6.6 17 3.4'),
  tick('tick-1', 'M4 10.400C5.3 12 6.5 13.8 7.3 16 9.4 11.4 12.3 7.2 16.3 4.3'),
  tick('tick-2', 'M3.2 12C5 12.5 6.7 14.3 7.9 16.6 9.7 11.6 13 6.4 17.3 4')].join('\n'));
