// The decision engine must be selective, able to refuse, and deterministic.
const test = require('node:test'), assert = require('node:assert'), load = require('./loadApp'), app = load();
const now = Date.UTC(2026, 11, 1), from = new Date(now), YEAR = 365.25 * 864e5, ED = app.EventDecision;
const bundles = load.randomBirths(300, 7, now).map(([d, a, b]) => ED.buildBundle(d, a, b));
const at = age => ED.buildBundle(new Date(now - age * YEAR), 28.6139, 77.209);
const facts = { marriage: { sex: 'Female' }, child: { sex: 'Male' } }, EVENTS = Object.keys(app.EVENT_DECISION_RULES.events);
// Rarer events are refused more often: the limit follows each question's own calibration.
const maxDenied = ev => 300 * app.EVENT_DECISION_RULES.calibrationShares[ev].denied * 1.8 + 12;
EVENTS.forEach(ev => test(`${ev}: selective over 300 random charts`, t => {
  const n = {}, cov = [];
  bundles.forEach(b => {
    const r = ED.evaluate(b, ev, facts[ev] || {}, { from, years: 10 });
    n[r.code] = (n[r.code] || 0) + 1;
    if (r.code === 'denied') assert.strictEqual(r.windows.length, 0);
    if (r.coverage !== undefined) cov.push(r.coverage);
    r.windows.forEach(w => { assert.ok(w.startDate >= from && w.endDate <= r.horizonEnd && w.why.length === 3); });
  });
  const mean = cov.reduce((a, b) => a + b, 0) / cov.length, sorted = cov.sort((a, b) => a - b);
  t.diagnostic(`${JSON.stringify(n)} mean coverage ${(mean * 100).toFixed(1)}% median ${(sorted[150] * 100 || 0).toFixed(1)}% max ${(sorted[sorted.length - 1] * 100).toFixed(0)}%`);
  assert.ok(mean < 0.2, `windows cover ${mean}`);
  assert.ok(n.denied > 0 && n.denied < maxDenied(ev), `denied ${n.denied}`);
  assert.ok((n.unlikely || 0) > 0 && (n.yes || 0) + (n.delayed || 0) > 100);
}));
test('children and very old clients', () => {
  const child = ED.evaluate(at(4), 'marriage', { sex: 'Female' }, { from, years: 10 });
  assert.ok(['notNow', 'denied'].includes(child.code) && !child.windows.length);
  assert.strictEqual(ED.evaluate(at(75), 'child', {}, { from }).code, 'na');
  ED.evaluate(at(15), 'marriage', { sex: 'Female' }, { from, years: 10 }).windows.forEach(w => assert.ok((w.startDate - (now - 15 * YEAR)) / YEAR >= 18));
});
test('client facts change the answer', () => {
  assert.strictEqual(ED.evaluate(at(30), 'marriage', { maritalStatus: 'married' }, { from }).code, 'na');
  assert.strictEqual(ED.evaluate(at(30), 'child', { sex: 'Female', children: 1 }, { from }).house, 7);
});
test('same input gives the same answer, and a birth-time check runs', () => {
  const b = at(29), a1 = ED.evaluate(b, 'property', {}, { from }), a2 = ED.evaluate(b, 'property', {}, { from });
  assert.strictEqual(JSON.stringify(a1), JSON.stringify(a2));
  const s = ED.stability(b, 'property', {}, { from }); assert.ok(typeof s.stable === 'boolean' && s.stable === !s.changes.length);
});
test('facts that rule a question out, and abroad: visit or stay', () => {
  const b = at(30), code = (id, f) => ED.evaluate(b, id, f, { from }).code;
  [['love', { maritalStatus: 'married' }], ['promotion', { work: 'unemployed' }], ['business', { work: 'business' }], ['sale', { owns: 'no' }], ['separation', { maritalStatus: 'single' }]].forEach(([id, f]) => assert.strictEqual(code(id, f), 'na', id));
  assert.strictEqual(ED.evaluate(at(74), 'job', {}, { from }).code, 'na'); assert.notStrictEqual(ED.evaluate(at(5), 'abroad', {}, { from }).code, 'na');
  assert.strictEqual(ED.evaluate(b, 'abroad', { purpose: 'visit' }, { from }).house, 9); assert.strictEqual(ED.evaluate(b, 'abroad', {}, { from }).house, 12);
});
test('job and promotion, purchase and sale do not simply repeat each other', () => {
  const key = (b, id) => ED.evaluate(b, id, {}, { from, years: 10 }).windows.map(w => +w.startDate).join();
  [['job', 'promotion'], ['property', 'sale']].forEach(([x, y]) => { const same = bundles.filter(b => key(b, x) && key(b, x) === key(b, y)).length; assert.ok(same < 15, `${x}/${y} same for ${same}`); });
});
test('the new questions name the soonest period of the best grade', () => {
  let moved = 0; bundles.slice(0, 80).forEach(b => ['job', 'vehicle'].forEach(id => { const w = ED.evaluate(b, id, {}, { from, years: 10 }).windows; if (!w.length) return;
    const g = w.filter(x => x.grade === w[0].grade); if (w.some(x => x.grade === 'Strong')) assert.strictEqual(w[0].grade, 'Strong'); g.forEach(x => assert.ok(x.startDate >= w[0].startDate)); if (g.some(x => x.score > w[0].score)) moved++; })); assert.ok(moved > 5);
});
