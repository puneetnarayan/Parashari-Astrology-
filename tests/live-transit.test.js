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
  [['north', true], ['south', true], ['north', false], ['south', false]].forEach(([layout, scale]) => {
    const found = [...app.liveChartSvg(layout, chart, now, { scale }).matchAll(/class="live-(transit|natal)" data-planet="(\w+)" data-house="(\d+)"/g)];
    assert.strictEqual(found.length, 19);
    found.forEach(([, kind, name, house]) => {
      const lon = kind === 'transit' ? pos[name] : name === 'As' ? chart.ascendant.longitude : chart.planets.find(p => p.name === name).longitude;
      assert.strictEqual(+house, (Math.floor(lon / 30) - asc + 12) % 12 + 1, `${layout} ${kind} ${name}`);
    });
  });
  assert.strictEqual(new Set(Object.values(app.get('LIVE_PLANET_COLORS'))).size, NAMES.length);
});
['north', 'south'].forEach(layout => test(`${layout}: degree scale puts each marker at its degree and keeps names apart`, () => {
  const inHouse = (r, p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([u, v]) => inside(r.points, p.x + u * p.w / 2, p.y + v * p.h / 2));
  const regions = app.liveScaleRegions(layout, 7);
  regions.forEach(r => {
    [0, 15, 30].forEach(d => assert.ok(inside(r.points, ...app.livePointAt(r, d))));
    // 30 degrees of one house lies nearest to 0 degrees of the next, not to its far end.
    const next = regions.find(q => q.house === r.house % 12 + 1), gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    assert.ok(gap(r.b, next.a) < gap(r.a, next.b), `house ${r.house} leads into the next`);
    [[1, 0], [29.9, 0.1], [22.5, 24.4, 29.3], [5, 5.2, 5.4, 6], [1, 3, 12, 16, 28, 29.5], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], Array.from({ length: 19 }, (_, i) => i / 3)].forEach(degs => {
      const items = degs.map((deg, i) => ({ deg, transit: i % 2 === 1, text: i % 3 ? "Me 24°23'15\"" : "Me 24°23'15\" R" }));
      const at = app.livePlaceLabels(r, items), id = `house ${r.house}, ${degs.length} planets`;
      assert.strictEqual(at.length, degs.length, id);
      at.forEach((p, i) => { assert.ok(inHouse(r, p), id + ' outside'); at.slice(i + 1).forEach(q => assert.ok(Math.abs(p.x - q.x) >= (p.w + q.w) / 2 - 0.01 || Math.abs(p.y - q.y) >= (p.h + q.h) / 2 - 0.01, id + ' overlap')); });
      if (degs.length <= 3 && layout === 'north') assert.ok(at[0].scale > 0.7, `${id} readable ${at[0].scale}`);
    });
  });
}));
test('aspect arrows follow the drishti rules, start faint, and highlight the chosen planet', () => {
  Object.assign(app, { chartDegreeFormat: x => x.toFixed(1), planetLabel: n => n });
  const count = { Mars: [4, 7, 8], Jupiter: [5, 7, 9], Saturn: [3, 7, 10] }, when = new Date(Date.UTC(2026, 11, 23, 12));
  const chart = app.generateBirthChart(new Date(Date.UTC(1970, 5, 2, 13)), 28.6, 77.2), now = app.liveTransitsAt(when);
  [['north', true], ['south', true], ['north', false], ['south', false]].forEach(([layout, scale]) => {
    const draw = picked => [...app.liveChartSvg(layout, chart, now, { scale, aspects: true, picked }).matchAll(/<g class="live-aspect( picked)?" data-from="(\w+):(\w+)" data-to-sign="(\d+)" opacity="([\d.]+)">(.*?)<\/g>/g)];
    const all = draw(null); assert.strictEqual(all.length, 30);
    [['native', chart.planets], ['now', now]].forEach(([kind, planets]) => planets.forEach(p => {
      const got = all.filter(a => a[2] === kind && a[3] === p.name).map(a => +a[4]).sort((a, b) => a - b);
      assert.deepStrictEqual(got, (count[p.name] || [7]).map(n => (Math.floor(p.longitude / 30) + n - 1) % 12).sort((a, b) => a - b), `${kind} ${p.name}`);
    }));
    all.forEach(a => { assert.ok(+a[5] < 0.4); assert.strictEqual(a[6].includes('stroke-dasharray'), a[2] === 'now'); });
    const sat = draw('now:Saturn'), lit = sat.filter(a => a[1]);
    assert.strictEqual(lit.length, 3); assert.ok(lit.every(a => a[2] === 'now' && a[3] === 'Saturn' && +a[5] === 1)); assert.ok(sat.filter(a => !a[1]).every(a => +a[5] < 0.1));
  });
  assert.ok(!app.liveChartSvg('north', chart, now, { scale: true, aspects: false }).includes('live-aspect'));
});
