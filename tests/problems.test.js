// Court, money, loss, illness, operation: verdicts must vary, stay selective and never contradict themselves.
const test = require('node:test'), assert = require('node:assert'), load = require('./loadApp'), app = load();
const now = Date.UTC(2026, 11, 1), from = new Date(now), DAY = 864e5, YEAR = 365.25 * DAY, ED = app.EventDecision, opts = { from, years: 10 };
const bundles = load.randomBirths(150, 11, now).map(([d, a, b]) => ED.buildBundle(d, a, b)), iso = t => new Date(t).toISOString().slice(0, 10);
const tally = (id, facts, t, each) => { const n = {}; bundles.forEach((b, i) => { const r = ED.evaluate(b, id, facts, opts); n[r.code] = (n[r.code] || 0) + 1; if (each) each(r, i); }); t.diagnostic(`${id} ${JSON.stringify(n)}`); return n; };
for (const [id, codes] of [['court', ['win', 'even', 'lose']], ['money', ['relief', 'partial', 'noRelief']], ['loss', ['lossHigh', 'lossSome', 'lossLow']], ['illness', ['recover', 'slow', 'noRecover']], ['separation', ['sepHigh', 'sepSome', 'sepLow']]])
  test(`${id}: every verdict occurs, periods are selective and never overlap`, t => {
    let cov = 0;
    const n = tally(id, {}, t, r => { cov += r.coverage / bundles.length;
      r.windows.forEach(w => { assert.ok(w.startDate >= from && w.endDate <= r.horizonEnd && w.why.length); r.difficult.forEach(d => assert.ok(w.endDate <= d.startDate || w.startDate >= d.endDate, 'good and difficult periods overlap')); }); });
    t.diagnostic(`${id} mean coverage ${(cov * 100).toFixed(1)}%`); assert.ok(cov < 0.2 && cov > 0.03);
    codes.forEach(c => assert.ok(n[c] >= 8, `${c} only ${n[c] || 0}`));
  });
test('relief is not promised while the antardasha that brought the problem still runs', () => {
  let blocked = 0;
  bundles.forEach(b => { const r = ED.evaluate(b, 'illness', { start_illness: '2026-09-01' }, opts); if (r.began.blockedUntil) { blocked++; r.windows.forEach(w => assert.ok(w.startDate >= r.began.blockedUntil)); } });
  assert.ok(blocked > 10);
});
test('operation: dates vary, blocked days are refused, urgent cases get no alternative dates', t => {
  const n = tally('operation', { opDate1: iso(now + 20 * DAY), bodyPart: '9' }, t, r => r.betterDays.forEach(d => { assert.strictEqual(d.grade, 'Favourable'); assert.ok(!d.bad.some(x => /body part|Chandrashtama/.test(x))); }));
  ['opGood', 'opMixed', 'opBad'].forEach(c => assert.ok(n[c] >= 8, `${c} only ${n[c] || 0}`));
  const u = ED.evaluate(bundles[0], 'operation', { urgency: 'urgent' }, opts); assert.ok(u.dates.length === 1 && !u.betterDays.length);
  assert.strictEqual(ED.evaluate(bundles[0], 'operation', { opDate1: '2020-01-01' }, opts).code, 'needsDate');
});
