// North Indian charts: houses run anti-clockwise from the top, and planet text stays inside its house.
const test = require('node:test'), assert = require('node:assert'), load = require('./loadApp'), app = load();
const houses = app.get('NORTH_INDIAN_HOUSES'), slots = app.get('northIndianSlots');
const poly = h => h.points.split(' ').map(p => p.split(',').map(Number)), mid = h => poly(h).reduce((a, p, _, l) => [a[0] + p[0] / l.length, a[1] + p[1] / l.length], [0, 0]);
test('houses run anti-clockwise: 2nd top left, 4th left, 7th bottom, 10th right', () => {
  const at = n => mid(houses[n - 1]).map(Math.round);
  assert.deepStrictEqual([1, 4, 7, 10].map(at), [[150, 75], [75, 150], [150, 225], [225, 150]]);
  assert.deepStrictEqual([at(2), at(12)], [[75, 25], [225, 25]]);
  const ang = houses.map(h => { const [x, y] = mid(h); return Math.atan2(150 - y, x - 150); });
  ang.forEach((a, i) => { const d = (ang[(i + 1) % 12] - a + 4 * Math.PI) % (2 * Math.PI); assert.ok(d > 0.3 && d < 0.8, `house ${i + 1} to the next: ${d}`); });
});
test('up to 9 planets fit inside every house without overlapping', () => {
  const inside = (pts, x, y) => { let c = false; pts.forEach(([x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c; }); return c; };
  houses.forEach(h => { for (const w of [36, 49.2]) for (let n = 0; n <= 9; n++) {
    const r = slots(h, n, w, 9.5); assert.strictEqual(r.slots.length, n, `house ${h.house}, ${n} planets`);
    r.slots.forEach(([x, y], i) => { const half = w * r.scale * 0.42; [-half, half].forEach(d => assert.ok(inside(poly(h), x + d, y - 2 * r.scale), `house ${h.house}, ${n} planets: outside`));
      r.slots.slice(i + 1).forEach(([a, b]) => assert.ok(Math.abs(a - x) >= w * r.scale - 0.01 || Math.abs(b - y) >= 9.5 * r.scale - 0.01)); });
  } });
});
test('North and South layouts agree with each other for every divisional chart', () => {
  const SIGNS = app.get('SIGNS'), VARGAS = app.get('DIVISIONAL_CHART_LIST'), SOUTH = app.get('SOUTH_INDIAN_GRID');
  // South Indian grid: Pisces top left, then Aries onwards clockwise around the edge.
  assert.deepStrictEqual([0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4].map(i => SOUTH[i]).join(), ['Pisces', ...SIGNS.slice(0, 11)].join());
  load.randomBirths(20, 5, Date.UTC(2026, 0, 1)).forEach(([d, a, b]) => {
    const c = app.EventDecision.buildBundle(d, a, b).chart, asc = c.ascendant.longitude;
    VARGAS.forEach(v => {
      const north = app.buildDivisionalNorthIndian(c.planets, asc, v).byHouse, south = app.buildDivisionalChartData(c.planets, v, asc).bySign;
      assert.ok(south[SIGNS[north[1].signIndex]].some(p => p.name === 'As'), `${v}: Ascendant is in house 1`);
      let n = 0; Object.values(north).forEach(h => h.planets.forEach(p => { n++; assert.ok(south[SIGNS[h.signIndex]].some(q => q.name === p.name && q.longitude === p.longitude)); })); assert.strictEqual(n, 9);
    });
  });
});
