// The app must agree with an independent program on 10 full charts. These run on
// the fallback ephemeris, where 0.01 degrees of Moon can move a dasha date about 5
// days. tests/browser-check.js repeats this on Swiss Ephemeris, within 1 day.
const test = require('node:test'), assert = require('node:assert'), app = require('./loadApp')();
const ref = require('./reference-charts.json');
ref.charts.forEach(r => {
  const [y, m, d, h, mi] = r.local, birth = new Date(Date.UTC(y, m - 1, d, h, mi) - r.tz * 36e5);
  const b = { chart: app.generateBirthChart(birth, r.lat, r.lon) };
  const lon = { Lagna: b.chart.ascendant.longitude }; b.chart.planets.forEach(p => { lon[p.name] = p.longitude; });
  test(`${r.place}: planets and Lagna within 0.02 degrees`, () => {
    for (const k in r.longitudes) { const x = Math.abs(((lon[k] - r.longitudes[k] + 540) % 360) - 180); assert.ok(x < 0.02, `${k} differs by ${x}`); }
  });
  test(`${r.place}: D4, D7, D9 signs`, () => {
    const signs = app.get('SIGNS');
    ['D4', 'D7', 'D9'].forEach(v => { for (const k in r[v]) {
      // Within 0.02 degrees of a division edge the fallback ephemeris may fall on the other side.
      const part = 30 / Number(v.slice(1)), e = (r.longitudes[k] % 30) % part; if (Math.min(e, part - e) < 0.02) continue;
      assert.strictEqual(app.vargaPosition(lon[k], v).sign, signs[r[v][k]], `${v} ${k}`); } });
  });
  test(`${r.place}: every antardasha lord matches, end dates within 6 days`, () => {
    const mine = app.computeVimshottariDasha(lon.Moon, birth).flatMap(md => md.antardashas.map(a => ({ md: md.lord, ad: a.lord, end: +a.endDate / 1000 })));
    const theirs = r.antardashas.filter(a => a.endUnix * 1000 > +birth);
    assert.ok(mine.length > 70);
    mine.forEach((a, i) => { const t = theirs[i]; if (!t) return;
      assert.strictEqual(`${a.md}-${a.ad}`, `${t.md}-${t.ad}`);
      assert.ok(Math.abs(a.end - t.endUnix) < 6 * 86400, `${a.md}-${a.ad} off by ${(a.end - t.endUnix) / 86400} days`); });
  });
});
test('birth mahadasha: sub-periods divide the full period', () => {
  const birth = new Date(Date.UTC(1990, 0, 15, 6, 30)), d = app.computeVimshottariDasha(140.909, birth);
  assert.deepStrictEqual(Array.from(d[0].antardashas, a => a.lord), ['Jupiter', 'Saturn', 'Mercury', 'Ketu']);
  assert.ok(d[0].antardashas[0].startDate < birth);
  assert.strictEqual(+d[0].antardashas[3].endDate, +d[1].startDate);
});
test('merged windows keep one grade', () => {
  assert.ok(app.sameWindowCharacter({ strength: { label: 'A' } }, { strength: { label: 'A' } }));
  assert.ok(!app.sameWindowCharacter({ strength: { label: 'A' } }, { strength: { label: 'B' } }));
  assert.ok(!app.sameWindowCharacter({ transit: { jupiter: { active: true } } }, { transit: { jupiter: { active: false } } }));
});
