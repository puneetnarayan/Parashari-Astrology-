// The decision engine must be selective, able to refuse, and deterministic.
const test = require('node:test'), assert = require('node:assert'), load = require('./loadApp'), app = load();
const now = Date.UTC(2026, 11, 1), from = new Date(now), YEAR = 365.25 * 864e5, ED = app.EventDecision;
const bundles = load.randomBirths(300, 7, now).map(([d, a, b]) => ED.buildBundle(d, a, b));
const at = age => ED.buildBundle(new Date(now - age * YEAR), 28.6139, 77.209);
const facts = { marriage: { sex: 'Female' }, property: {}, child: { sex: 'Male' } };
['marriage', 'property', 'child'].forEach(ev => test(`${ev}: selective over 300 random charts`, t => {
  const n = {}, cov = [];
  bundles.forEach(b => {
    const r = ED.evaluate(b, ev, facts[ev], { from, years: 10 });
    n[r.code] = (n[r.code] || 0) + 1;
    if (r.code === 'denied') assert.strictEqual(r.windows.length, 0);
    if (r.coverage !== undefined) cov.push(r.coverage);
    r.windows.forEach(w => { assert.ok(w.startDate >= from && w.endDate <= r.horizonEnd && w.why.length === 3); });
  });
  const mean = cov.reduce((a, b) => a + b, 0) / cov.length, sorted = cov.sort((a, b) => a - b);
  t.diagnostic(`${JSON.stringify(n)} mean coverage ${(mean * 100).toFixed(1)}% median ${(sorted[150] * 100 || 0).toFixed(1)}% max ${(sorted[sorted.length - 1] * 100).toFixed(0)}%`);
  assert.ok(mean < 0.2, `windows cover ${mean}`);
  assert.ok(n.denied > 0 && n.denied < 45, `denied ${n.denied}`);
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
