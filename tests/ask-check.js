// Ask a Question: list, search, one-answer PDFs, menu; and the live chart's aspect boxes. Needs playwright.
// Runs beside ui-check.js. Run: node tests/ask-check.js [folder for pictures]
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), out = process.argv[2], TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 1000 } }), errs = []; p.setDefaultTimeout(10000);
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${srv.address().port}/index.html`); await p.waitForFunction(() => window.SWISSEPH_READY, null, { timeout: 30000 }); await p.evaluate(() => document.body.classList.remove('locked'));
  const chart = async (d, t) => p.evaluate(([d, t]) => { const s = (i, v) => { document.getElementById(i).value = v; };
    s('birthLocalDate', d); s('birthLocalTime', t); s('birthLat', '28.6139'); s('birthLon', '77.2090'); s('timezoneMode', 'offset'); s('utcOffset', '+5:30'); generateChart(); }, [d, t]);
  // Opens a question from the list, going back to it first if an answer is showing.
  const pick = async id => { if (await p.locator('#ed-back').count()) await p.evaluate(() => document.getElementById('ed-back').click()); await p.locator(`.ed-q[data-ask="${id}"]`).evaluate(x => x.click()); await p.waitForSelector('#ed-answer', { state: 'attached' }); };
  await chart('1995-06-14', '09:20'); await p.click('#tabBtnEventDecision');
  assert.strictEqual(await p.locator('.ed-q').count(), 18); assert.strictEqual(await p.locator('#ed-answer').count(), 0);
  assert.strictEqual(await p.locator('#ed-glance tbody tr').count(), 12); assert.strictEqual(await p.locator('#ed-glance-problems tbody tr').count(), 6);
  assert.doesNotMatch(await p.textContent('#ed-root'), /undefined|NaN|null|Invalid|\[object/); assert.match(await p.textContent('#ed-root'), /14 Jun 1995,? 09:20/);
  assert.deepStrictEqual(await p.evaluate(() => ['marriage', 'property', 'court', 'illness', 'operation'].filter(x => EventDecisionUI.askedAbout(x))), []); // a glance is not a question asked
  // The table and the full answer must agree.
  for (const id of ['marriage', 'property', 'child', 'court', 'money', 'loss', 'illness', 'job', 'promotion', 'business', 'sale', 'vehicle', 'inheritance', 'love', 'abroad', 'education', 'separation']) { const row = await p.locator(`[data-ask="${id}"].ed-link`).evaluate(x => [...x.closest('tr').cells].map(c => c.textContent));
    await p.locator(`.ed-link[data-ask="${id}"]`).click(); assert.strictEqual(await p.textContent('#ed-answer .ed-verdict'), row[1]); const d = row[2].match(/\d\d \w+ \d{4}/); if (d) assert.ok((await p.textContent('#ed-root')).includes(d[0]), id); assert.match(await p.textContent('#ed-sure'), /Birth time.*Not yet tested/s); await p.click('#ed-back'); }
  const found = async t => { await p.fill('#ed-search', t); return [await p.locator('#ed-questions .ed-q').evaluateAll(x => x.map(e => e.dataset.ask).join()), /no rules for this question/.test(await p.textContent('#ed-questions'))]; };
  for (const [t, ids, none] of [['loan', 'money', false], ['surgery', 'operation', false], ['When will my court case end?', 'court', false], ['when will I buy a house', 'property', false], ['when will my case end', 'court', false], ['will I lose my job', 'job,loss', true], ['promotion', 'promotion', false], ['new job', 'job', false], ['divorce', 'separation', false], ['sell my flat', 'sale', false], ['buy a car', 'vehicle', false], ['visa', 'abroad', false], ['lottery', '', true], ['', 'marriage,child,love,separation,job,promotion,business,property,sale,vehicle,money,loss,inheritance,court,illness,operation,abroad,education', false]]) assert.deepStrictEqual(await found(t), [ids, none], t);
  await p.fill('#ed-search', 'surgery'); await p.press('#ed-search', 'Enter'); assert.match(await p.textContent('#ed-title'), /operation/); await p.click('#ed-back');
  if (out) await p.screenshot({ path: `${out}/home.png`, fullPage: true });
  // Menu: eight main tabs, the rest folded; opening a folded tab unfolds it. Generating a chart opens the question list.
  assert.strictEqual(await p.locator('.tab-strip .tab-button:visible').count(), 8); assert.strictEqual(await p.locator('.tab-strip .tab-button').count(), 62);
  await p.click('#tabBtnMain'); await p.click('#generateChartBtn'); await p.waitForSelector('#ed-search'); assert.ok(await p.isVisible('#tabEventDecision'));
  await p.evaluate(() => { snState.records = [{ Name: 'T', Sex: 'Female', BirthDate: '1990-01-02', BirthTime: '10:00', Latitude: '28.6', Longitude: '77.2', TimezoneMode: 'offset', UTCOffset: '+5:30' }]; document.getElementById('tabBtnSavedNatives').click(); snLoadRecord(0); });
  assert.ok(await p.isVisible('#ed-search')); assert.match(await p.textContent('#ed-root'), /02 Jan 1990,? 10:00/); assert.strictEqual(await p.evaluate(() => EventDecisionUI.currentFacts().sex), 'Female');
  await p.evaluate(() => { snState.records = []; document.getElementById('snSex').value = ''; }); await chart('1995-06-14', '09:20'); await p.click('#tabBtnEventDecision'); console.log('question list ok');
  // The one-answer PDF: both wordings of a question download; every question fits on two pages.
  await pick('job'); for (const k of ['client', 'full']) { const d = p.waitForEvent('download', { timeout: 30000 }); await p.click(`[data-ed-pdf="${k}"]`); const f = await d; assert.match(f.suggestedFilename(), k === 'full' ? /^Answer-FullTruth-job-Client/ : /^Answer-job-Client/); if (out) await f.saveAs(`${out}/answer-${k}.pdf`); }
  const pages = await p.evaluate(async () => { const o = {}, dl = ReportsPdfBuilder.download; ReportsPdfBuilder.download = () => {};
    const b = { chart: state.chart, dasha: state.dasha, shadbala: state.shadbala, ashtakvarga: computeAshtakvarga(state.chart.planets, state.chart.ascendant.longitude) }, R = EVENT_DECISION_RULES;
    for (const id of [...Object.keys(R.events), ...Object.keys(R.problems)]) { const r = EventDecision.evaluate(b, id, id === 'operation' ? { opDate1: new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10) } : {}, { from: new Date(), years: 10 });
      o[id] = [(await EventDecisionUI.answerPdf(r, null, false)).getNumberOfPages(), (await EventDecisionUI.answerPdf(r, null, true)).getNumberOfPages()]; } ReportsPdfBuilder.download = dl; return o; });
  console.log('pdf pages', JSON.stringify(pages)); assert.ok(Object.keys(pages).length === 18 && Object.values(pages).every(x => x[0] <= 2 && x[1] <= 2));
  // Aspect checkboxes above the live chart.
  await p.click('#tabBtnCharts'); const lines = () => p.evaluate(() => ['native', 'now'].map(k => document.querySelectorAll(`#liveChart .live-aspect[data-from^="${k}:"]`).length).join()), boxes = () => p.evaluate(() => [...document.querySelectorAll('[data-aspects]')].map(x => +x.checked).join(''));
  const state3 = async w => assert.strictEqual(`${await lines()} ${await boxes()}`, w); const tick = k => p.click(`[data-aspects="${k}"]`);
  await state3('15,15 011'); await tick('native'); await state3('0,15 001'); await tick('now'); await state3('0,0 100'); await tick('native'); await state3('15,0 010'); await p.hover('#liveChart g[tabindex][data-pick="now:Saturn"]'); assert.strictEqual(await p.locator('#liveChart .picked').count(), 0);
  await tick('none'); await state3('0,0 100'); await p.waitForTimeout(1200); await state3('0,0 100'); await tick('none'); await state3('15,15 011'); if (out) await p.locator('#liveTransitOutput').screenshot({ path: `${out}/live3.png` });
  await p.click('#tabBtnEventDecision'); console.log('pdf and aspect boxes ok');
  assert.deepStrictEqual(errs, []); await b.close(); srv.close();
})().catch(e => { console.error(e.stack || e.message); process.exit(1); });
