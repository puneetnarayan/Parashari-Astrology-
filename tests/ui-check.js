// Drives the real page: chart -> Ask a Question -> each event -> old tabs. Needs playwright.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), out = process.argv[2], TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
  await p.goto(`http://localhost:${srv.address().port}/index.html`); await p.waitForFunction(() => window.SWISSEPH_READY, null, { timeout: 30000 });
  
  const chart = async (d, t) => p.evaluate(([d, t]) => { const s = (i, v) => { document.getElementById(i).value = v; };
    s('birthLocalDate', d); s('birthLocalTime', t); s('birthLat', '28.6139'); s('birthLon', '77.2090'); s('timezoneMode', 'offset'); s('utcOffset', '+5:30'); generateChart(); }, [d, t]);
  await chart('1995-06-14', '09:20'); await p.click('#tabBtnEventDecision');
  for (const ev of ['marriage', 'property', 'child']) { await p.selectOption('[data-ed="event"]', ev);
    console.log(ev, '|', (await p.textContent('#ed-answer')).replace(/\s+/g, ' ').trim()); if (out) await p.screenshot({ path: `${out}/${ev}.png`, fullPage: true }); }
  await p.selectOption('[data-ed="event"]', 'marriage'); await p.selectOption('[data-ed="maritalStatus"]', 'married'); assert.match(await p.textContent('#ed-answer'), /Does not apply/);
  await p.click('#tabBtnMarriageTiming'); await p.click('#tabMarriageTiming .ed-open-link'); assert.ok(await p.isVisible('#ed-answer'));
  await chart('2015-03-01', '12:00'); await p.click('#tabBtnDasha'); await p.click('#dashaColumnMD .dasha-lord-link'); console.log('dasha |', (await p.textContent('#dashaColumnAD tbody')).replace(/\s+/g, ' ').slice(0, 220));
  await p.click('#dashaColumnAD .dasha-lord-link'); console.log('pratyantar rows', await p.locator('#dashaColumnPD tbody tr').count());
  await p.click('#tabBtnEventDecision'); assert.strictEqual(await p.inputValue('[data-ed="maritalStatus"]'), '');
  await chart('1995-06-14', '09:20'); let n = 0;
  for (const h of await p.$$('.tab-button')) { await h.evaluate(x => x.click()); n++; }
  const rep = await p.evaluate(async () => { const F = ReportsEngine.collectTopicFindings(null, 5);
    return F.map(f => [f.topic.id, f.ok, f.windows && f.windows.length, f.omitted, f.clientSummary || '']); });
  assert.ok(rep.every(r => !r[1] || r[2] <= 6)); console.log(rep.filter(r => r[4]).map(r => r.join(' | ')).join('\n'));
  await p.evaluate(() => document.getElementById('tabBtnReports').click());
  const dl = p.waitForEvent('download', { timeout: 90000 }); const texts = await p.evaluate(() => [...document.querySelectorAll('#reports-root button')].map(b => b.textContent.trim()));
  await p.evaluate(() => [...document.querySelectorAll('#reports-root button')].find(b => /download|generate/i.test(b.textContent)).click());
  const file = await dl; if (out) await file.saveAs(`${out}/report.pdf`); console.log('buttons', texts, 'pdf', file.suggestedFilename());
  await p.setViewportSize({ width: 390, height: 800 }); await p.click('#tabBtnEventDecision').catch(() => p.evaluate(() => document.getElementById('tabBtnEventDecision').click()));
  if (out) await p.screenshot({ path: `${out}/mobile.png` });
  console.log('tabs opened', n, 'errors', errs.length, errs.slice(0, 5)); await b.close(); srv.close(); process.exitCode = errs.length ? 1 : 0;
})().catch(e => { console.error(e.message); process.exit(1); });
