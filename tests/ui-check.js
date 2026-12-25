// Drives the real page: chart -> Ask a Question -> each event -> old tabs. Needs playwright.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), out = process.argv[2], TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
// Stands in for Supabase, so the login form is tested without a real password.
async function fakeSupabase(p) {
  const user = id => ({ id, aud: 'authenticated', role: 'authenticated', email: 'x@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });
  await p.route('**/*.supabase.co/**', r => { const u = r.request().url(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const send = (status, body) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (r.request().method() === 'OPTIONS') return send(200, {}); if (!/auth\/v1\/token/.test(u)) return send(200, []);
    const pw = JSON.parse(r.request().postData() || '{}').password; if (pw === 'wrong') return send(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), id = pw === 'stranger' ? '00000000-0000-4000-8000-000000000000' : '6b7c07aa-f233-49b8-9cca-d3cd009e5bda', exp = Math.floor(Date.now() / 1000) + 3600;
    return send(200, { access_token: `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: id, exp })}.c2ln`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: user(id) }); });
}
async function checkLogin(p, out) {
  const go = async pw => { await p.fill('#loginEmail', 'x@example.com'); await p.fill('#loginPassword', pw); await p.click('#loginBtn'); };
  assert.ok(await p.isVisible('#loginForm') && !await p.isVisible('.app-shell') && !await p.isVisible('#logoutBtn')); if (out) await p.screenshot({ path: `${out}/login.png` });
  await go('wrong'); await p.waitForFunction(() => /Wrong email or password/.test(document.getElementById('loginMsg').textContent)); assert.ok(!await p.isVisible('.app-shell'));
  await go('stranger'); await p.waitForFunction(() => /does not have access/.test(document.getElementById('loginMsg').textContent)); assert.ok(!await p.isVisible('.app-shell'));
  await go('right'); await p.waitForSelector('.app-shell'); assert.ok(!await p.isVisible('#loginForm'));
  await p.reload(); await p.waitForSelector('.app-shell'); // stays signed in
  await Promise.all([p.waitForEvent('load'), p.click('#logoutBtn')]); await p.waitForSelector('#loginForm'); assert.ok(!await p.isVisible('.app-shell'));
  await go('right'); await p.waitForSelector('.app-shell'); console.log('login ok');
}
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
  await fakeSupabase(p); await p.goto(`http://localhost:${srv.address().port}/index.html`); await p.waitForFunction(() => window.SWISSEPH_READY, null, { timeout: 30000 }); await checkLogin(p, out); await p.waitForFunction(() => window.SWISSEPH_READY, null, { timeout: 30000 });
  
  const chart = async (d, t) => p.evaluate(([d, t]) => { const s = (i, v) => { document.getElementById(i).value = v; };
    s('birthLocalDate', d); s('birthLocalTime', t); s('birthLat', '28.6139'); s('birthLon', '77.2090'); s('timezoneMode', 'offset'); s('utcOffset', '+5:30'); generateChart(); }, [d, t]);
  // Opens a question from the list, going back to it first if an answer is showing.
  const pick = async id => { if (await p.locator('#ed-back').count()) await p.evaluate(() => document.getElementById('ed-back').click()); await p.locator(`.ed-q[data-ask="${id}"]`).evaluate(x => x.click()); await p.waitForSelector('#ed-answer', { state: 'attached' }); };
  await chart('1995-06-14', '09:20'); await p.click('#tabBtnEventDecision');
  assert.strictEqual(await p.locator('.ed-q').count(), 8); assert.strictEqual(await p.locator('#ed-answer').count(), 0);
  assert.strictEqual(await p.locator('#ed-glance tbody tr').count(), 3); assert.strictEqual(await p.locator('#ed-glance-problems tbody tr').count(), 5);
  assert.doesNotMatch(await p.textContent('#ed-root'), /undefined|NaN|null|Invalid|\[object/); assert.match(await p.textContent('#ed-root'), /14 Jun 1995,? 09:20/);
  assert.deepStrictEqual(await p.evaluate(() => ['marriage', 'property', 'court', 'illness', 'operation'].filter(x => EventDecisionUI.askedAbout(x))), []); // a glance is not a question asked
  // The table and the full answer must agree.
  for (const id of ['marriage', 'property', 'child', 'court', 'money', 'loss', 'illness']) { const row = await p.locator(`[data-ask="${id}"].ed-link`).evaluate(x => [...x.closest('tr').cells].map(c => c.textContent));
    await p.locator(`.ed-link[data-ask="${id}"]`).click(); assert.strictEqual(await p.textContent('#ed-answer .ed-verdict'), row[1]); const d = row[2].match(/\d\d \w+ \d{4}/); if (d) assert.ok((await p.textContent('#ed-root')).includes(d[0]), id); assert.match(await p.textContent('#ed-sure'), /Birth time.*Not yet tested/s); await p.click('#ed-back'); }
  const found = async t => { await p.fill('#ed-search', t); return [await p.locator('#ed-questions .ed-q').evaluateAll(x => x.map(e => e.dataset.ask).join()), /no rules for this question/.test(await p.textContent('#ed-questions'))]; };
  for (const [t, ids, none] of [['loan', 'money', false], ['surgery', 'operation', false], ['When will my court case end?', 'court', false], ['when will I buy a house', 'property', false], ['when will my case end', 'court', false], ['will I lose my job', 'loss', true], ['promotion', '', true], ['', 'marriage,child,property,money,loss,court,illness,operation', false]]) assert.deepStrictEqual(await found(t), [ids, none], t);
  await p.fill('#ed-search', 'surgery'); await p.press('#ed-search', 'Enter'); assert.match(await p.textContent('#ed-title'), /operation/); await p.click('#ed-back');
  if (out) await p.screenshot({ path: `${out}/home.png`, fullPage: true });
  // Menu: eight main tabs, the rest folded; opening a folded tab unfolds it. Generating a chart opens the question list.
  assert.strictEqual(await p.locator('.tab-strip .tab-button:visible').count(), 8); assert.strictEqual(await p.locator('.tab-strip .tab-button').count(), 62);
  await p.click('#tabBtnMain'); await p.click('#generateChartBtn'); await p.waitForSelector('#ed-search'); assert.ok(await p.isVisible('#tabEventDecision'));
  await p.evaluate(() => { snState.records = [{ Name: 'T', Sex: 'Female', BirthDate: '1990-01-02', BirthTime: '10:00', Latitude: '28.6', Longitude: '77.2', TimezoneMode: 'offset', UTCOffset: '+5:30' }]; document.getElementById('tabBtnSavedNatives').click(); snLoadRecord(0); });
  assert.ok(await p.isVisible('#ed-search')); assert.match(await p.textContent('#ed-root'), /02 Jan 1990,? 10:00/); assert.strictEqual(await p.evaluate(() => EventDecisionUI.currentFacts().sex), 'Female');
  await p.evaluate(() => { snState.records = []; document.getElementById('snSex').value = ''; }); await chart('1995-06-14', '09:20'); await p.click('#tabBtnEventDecision'); console.log('question list ok');
  for (const ev of ['marriage', 'property', 'child']) { await pick(ev);
    console.log(ev, '|', (await p.textContent('#ed-answer')).replace(/\s+/g, ' ').trim()); if (out) await p.screenshot({ path: `${out}/${ev}.png`, fullPage: true }); }
  for (const ev of ['court', 'money', 'loss', 'illness', 'operation']) { await pick(ev);
    if (ev === 'court') { await p.selectOption('[data-ed="role"]', 'defendant'); await p.fill('[data-ed="start_court"]', '2025-02-10'); }
    if (ev === 'illness') await p.fill('[data-ed="start_illness"]', '2026-01-10');
    if (ev === 'operation') { assert.match(await p.textContent('#ed-answer'), /Date needed/); const d = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
      await p.fill('[data-ed="opDate1"]', d); await p.selectOption('[data-ed="bodyPart"]', '9'); }
    const t = await p.textContent('#ed-root'); assert.doesNotMatch(t, /undefined|NaN|\[object/);
    console.log(ev, '|', (await p.textContent('#ed-answer')).replace(/\s+/g, ' ').trim()); if (out) await p.screenshot({ path: `${out}/${ev}.png`, clip: { x: 250, y: 80, width: 980, height: 1500 }, fullPage: true }); }
  await pick('illness'); assert.ok(await p.locator('#ed-left-out li').count() > 0); await p.selectOption('[data-ed="level"]', 'client');
  assert.strictEqual(await p.locator('#ed-left-out').count(), 0); assert.doesNotMatch(await p.textContent('#ed-root'), /Evidence against|afflicted/); console.log('client view |', (await p.textContent('#ed-answer')).replace(/\s+/g, ' ').trim());
  if (out) await p.screenshot({ path: `${out}/client.png`, clip: { x: 250, y: 80, width: 980, height: 900 }, fullPage: true }); await p.selectOption('[data-ed="level"]', 'full');
  await pick('marriage'); await p.selectOption('[data-ed="maritalStatus"]', 'married'); assert.match(await p.textContent('#ed-answer'), /Does not apply/);
  await p.evaluate(() => document.getElementById('tabBtnMarriageTiming').click()); assert.ok(await p.isVisible('#tabBtnMarriageTiming')); await p.click('#tabMarriageTiming .ed-open-link'); assert.ok(await p.isVisible('#ed-answer'));
  await chart('2015-03-01', '12:00'); await p.click('#tabBtnDasha'); await p.click('#dashaColumnMD .dasha-lord-link'); console.log('dasha |', (await p.textContent('#dashaColumnAD tbody')).replace(/\s+/g, ' ').slice(0, 220));
  await p.click('#dashaColumnAD .dasha-lord-link'); console.log('pratyantar rows', await p.locator('#dashaColumnPD tbody tr').count());
  await p.click('#tabBtnEventDecision'); await pick('marriage'); assert.strictEqual(await p.inputValue('[data-ed="maritalStatus"]'), '');
  await chart('1995-06-14', '09:20'); let n = 0;
  for (const h of await p.$$('.tab-strip .tab-button')) { await h.evaluate(x => x.click()); n++; }
  const rep = await p.evaluate(async () => { const F = ReportsEngine.collectTopicFindings(null, 5);
    return F.map(f => [f.topic.id, f.ok, f.windows && f.windows.length, f.omitted, f.wording ? f.wording.client.label : '']); });
  assert.ok(rep.every(r => !r[1] || r[2] <= 6)); console.log(rep.filter(r => r[4]).map(r => r.join(' | ')).join('\n'));
  await p.evaluate(() => document.getElementById('tabBtnReports').click());
  const dl = p.waitForEvent('download', { timeout: 90000 }); const texts = await p.evaluate(() => [...document.querySelectorAll('#reports-root button')].map(b => b.textContent.trim()));
  await p.evaluate(() => [...document.querySelectorAll('#reports-root button')].find(b => /download|generate/i.test(b.textContent)).click());
  const file = await dl; if (out) await file.saveAs(`${out}/report.pdf`); console.log('buttons', texts, 'pdf', file.suggestedFilename());
  const probs = () => p.evaluate(() => ReportsEngine.collectTopicFindings(['legalMatter', 'loanDebtRelief', 'healthRecovery'], 5).map(f => [f.topic.id, f.notAsked ? 'not asked' : f.wording.client.label]));
  await chart('1988-02-03', '18:40'); assert.ok((await probs()).every(x => x[1] === 'not asked'));
  await p.evaluate(() => document.getElementById('tabBtnEventDecision').click()); for (const e of ['court', 'money', 'illness']) await pick(e);
  const asked = await probs(); assert.ok(asked.every(x => x[1] && x[1] !== 'not asked')); console.log(asked.map(x => x.join(' | ')).join('\n'));
  await p.evaluate(() => { document.getElementById('tabBtnReports').click(); [...document.querySelectorAll('#reports-root input[type=radio]')].find(x => /research/i.test(x.value)).click(); });
  const dl2 = p.waitForEvent('download', { timeout: 90000 }); await p.evaluate(() => [...document.querySelectorAll('#reports-root button')].find(b => /generate/i.test(b.textContent)).click());
  const f2 = await dl2; if (out) await f2.saveAs(`${out}/res.pdf`);
  const lay = async (level, name) => { await p.evaluate(l => { [...document.querySelectorAll('#reports-root input[type=radio]')].find(x => x.value === 'layman').click(); const s = document.getElementById('reports-disclosure'); if (s.value !== 'client' && l === 'client') throw new Error('not mellowed by default'); s.value = l; s.dispatchEvent(new Event('change')); }, level);
    const d = p.waitForEvent('download', { timeout: 90000 }); await p.evaluate(() => [...document.querySelectorAll('#reports-root button')].find(b => /generate/i.test(b.textContent)).click()); const x = await d; if (out) await x.saveAs(`${out}/${name}.pdf`); console.log(x.suggestedFilename()); };
  await lay('client', 'layclient'); await lay('full', 'layfull');
  await p.setViewportSize({ width: 390, height: 800 }); await p.click('#tabBtnEventDecision').catch(() => p.evaluate(() => document.getElementById('tabBtnEventDecision').click()));
  assert.ok(await p.evaluate(() => document.getElementById('appSidebar').classList.contains('collapsed'))); await p.click('#sidebarToggleBtn'); await p.click('#tabBtnDasha'); assert.ok(await p.evaluate(() => document.getElementById('appSidebar').classList.contains('collapsed') && document.getElementById('tabDasha').classList.contains('active')));
  await p.click('#sidebarToggleBtn'); await p.click('#tabBtnEventDecision');
  if (out) { await p.waitForTimeout(300); await p.screenshot({ path: `${out}/mobile.png` }); }
  console.log('tabs opened', n, 'errors', errs.length, errs.slice(0, 5)); await b.close(); srv.close(); process.exitCode = errs.length ? 1 : 0;
})().catch(e => { console.error(e.stack || e.message); process.exit(1); });
