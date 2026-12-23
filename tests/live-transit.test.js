// The live chart must keep every planet inside its own house, without overlaps, however crowded.
const test = require('node:test'), assert = require('node:assert');
const app = require('./loadApp')();
const SIGNS = app.get('SIGNS'), NAMES = ['As', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const inside = (pts, x, y) => { const s = pts.map(([ax, ay], i) => { const [bx, by] = pts[(i + 1) % pts.length]; return (bx - ax) * (y - ay) - (by - ay) * (x - ax); }); return s.every(v => v >= -0.01) || s.every(v => v <= 0.01); };
['north', 'south'].forEach(layout => test(`${layout}: all planets fit in one house`, () => {
  ["Me 24°23' R", 'Me 24°23\'15" R'].forEach(text => app.liveRegions(layout, 7).forEach(r => [[0, 1], [1, 0], [3, 2], [5, 5], [10, 9]].forEach(([a, b]) => {
    const mk = (n, transit) => Array.from({ length: n }, (_, i) => ({ text, transit, i }));
    const at = app.liveSlots(r, [mk(a, false), mk(b, true)]), id = `house ${r.house}, ${a}+${b}`;
    assert.strictEqual(at.length, a + b, id); assert.strictEqual(new Set(at.map(p => p.item.transit + '' + p.item.i)).size, a + b, id);
    at.forEach((p, i) => {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => assert.ok(inside(r.points, p.x + u * p.w / 2, p.y + v * p.h / 2), id + ' outside'));
      at.slice(i + 1).forEach(q => assert.ok(Math.abs(p.x - q.x) >= (p.w + q.w) / 2 - 0.01 || Math.abs(p.y - q.y) >= (p.h + q.h) / 2 - 0.01, id + ' overlap'));
    });
    if (a && b) assert.ok(Math.max(...at.filter(p => !p.item.transit).map(p => p.y)) < Math.min(...at.filter(p => p.item.transit).map(p => p.y)), id + ' native first');
    if (a + b <= 5) assert.ok(at[0].scale > 0.6, id + ` readable ${at[0].scale}`);
  })));
}));
test('every planet is drawn in the house its sign gives', () => {
  Object.assign(app, { chartDegreeFormat: x => x.toFixed(1), planetLabel: n => n });
  const when = new Date(Date.UTC(2026, 11, 23, 12)), chart = app.generateBirthChart(new Date(Date.UTC(1970, 5, 2, 13)), 28.6, 77.2), now = app.liveTransitsAt(when);
  const asc = Math.floor(chart.ascendant.longitude / 30), pos = app.computePlanetLongitudes(when);
  ['north', 'south'].forEach(layout => {
    const found = [...app.liveChartSvg(layout, chart, now).matchAll(/class="live-(transit|natal)" data-planet="(\w+)" data-house="(\d+)"/g)];
    assert.strictEqual(found.length, 19);
    found.forEach(([, kind, name, house]) => {
      const lon = kind === 'transit' ? pos[name] : name === 'As' ? chart.ascendant.longitude : chart.planets.find(p => p.name === name).longitude;
      assert.strictEqual(+house, (Math.floor(lon / 30) - asc + 12) % 12 + 1, `${layout} ${kind} ${name}`);
    });
  });
  assert.strictEqual(new Set(Object.values(app.get('LIVE_PLANET_COLORS'))).size, NAMES.length);
});
