// Strict check of the real app (Swiss Ephemeris) in a browser. Needs playwright.
// Run: node tests/browser-check.js
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto(`http://localhost:${srv.address().port}/index.html`);
  await p.waitForFunction(() => window.SWISSEPH_READY, null, { timeout: 30000 });
  const out = await p.evaluate(charts => charts.map(r => {
    const [y, m, d, h, mi] = r.local, birth = new Date(Date.UTC(y, m - 1, d, h, mi) - r.tz * 36e5), c = generateBirthChart(birth, r.lat, r.lon);
    const lon = { Lagna: c.ascendant.longitude }; c.planets.forEach(x => { lon[x.name] = x.longitude; });
    let deg = 0, varga = 0, lords = 0, days = 0;
    for (const k in r.longitudes) deg = Math.max(deg, Math.abs(((lon[k] - r.longitudes[k] + 540) % 360) - 180));
    ['D4', 'D7', 'D9'].forEach(v => { for (const k in r[v]) if (vargaPosition(lon[k], v).sign !== SIGNS[r[v][k]]) varga++; });
    const mine = computeVimshottariDasha(lon.Moon, birth).flatMap(M => M.antardashas.map(a => [M.lord, a.lord, a.endDate / 1000]));
    const ref = r.antardashas.filter(a => a.endUnix * 1000 > +birth);
    mine.slice(0, ref.length).forEach((a, i) => { if (a[0] !== ref[i].md || a[1] !== ref[i].ad) lords++; days = Math.max(days, Math.abs(a[2] - ref[i].endUnix) / 86400); });
    return { place: r.place, maxDegrees: +deg.toFixed(4), vargaMismatches: varga, dashaLordMismatches: lords, maxDashaDays: +days.toFixed(2), compared: Math.min(mine.length, ref.length) };
  }), require('./reference-charts.json').charts);
  console.table(out); await b.close(); srv.close();
  const bad = out.filter(o => o.maxDegrees > 0.02 || o.vargaMismatches || o.dashaLordMismatches || o.maxDashaDays > 1);
  console.log(bad.length ? 'FAIL' : 'PASS'); process.exitCode = bad.length ? 1 : 0;
})();
