// The mellowed wording must keep the verdict's meaning, and nothing it drops may go unreported to the astrologer.
const test = require('node:test'), assert = require('node:assert'), load = require('./loadApp'), app = load();
const now = Date.UTC(2026, 11, 1), from = new Date(now), ED = app.EventDecision, opts = { from, years: 5 };
const bundles = load.randomBirths(120, 23, now).map(([d, a, b]) => ED.buildBundle(d, a, b));
// What the client text must still say for each verdict.
const KEEPS = { na: /does not apply/, denied: /does not show/, unlikely: /limited/, notNow: /not showing/, delayed: /longer than hoped/, yes: /supports/,
  win: /Your side has the advantage/, even: /open/, lose: /other side looks stronger/, relief: /easing/, partial: /pressure can return/, noRelief: /likely to continue/,
  lossHigh: /real risk of losing money/, lossSome: /needs more care/, lossLow: /No strongly risky/, recover: /supports recovery/, slow: /likely to be slow.*may remain or return/, noRecover: /recovery does not show/,
  sepHigh: /seriously tested/, sepSome: /some strain/, sepLow: /No major threat/,
  opGood: /is supportive/, opMixed: /only partly supportive/, opBad: /not a supportive/, needsDate: /date is needed/ };
const FORBIDDEN = /\b(death|die|dies|fatal|longevity|maraka|son|daughter|boy|girl)\b/i;
const CASES = [['marriage', { sex: 'Female' }], ['marriage', { maritalStatus: 'married' }], ['property', {}], ['child', { sex: 'Female' }], ['court', { role: 'defendant', start_court: '2025-03-01', decisionDate: '2027-06-01' }], ['money', { start_money: '2024-05-01' }],
  ['loss', {}], ['illness', { start_illness: '2026-06-01' }], ['operation', { opDate1: '2026-12-20', opDate2: '2027-01-12' }], ['operation', { urgency: 'urgent' }], ['operation', {}],
  ['separation', { start_separation: '2026-05-01' }], ...['job', 'promotion', 'business', 'sale', 'vehicle', 'inheritance', 'love', 'abroad', 'education'].map(id => [id, {}])];
const seen = {};
CASES.forEach(([id, facts], n) => test(`${id} ${JSON.stringify(facts)}: same meaning in both wordings`, () => {
  bundles.forEach((b, i) => {
    const r = ED.evaluate(b, id, facts, opts), before = JSON.stringify(r), st = i < 12 ? ED.stability(b, id, facts, opts) : { minutes: 5, stable: false, changes: ['Changed.'] };
    const f = ED.wording(r, 'full', st), c = ED.wording(r, 'client', st); seen[r.code] = (seen[r.code] || 0) + 1;
    assert.strictEqual(JSON.stringify(r), before, 'wording must not alter the verdict');
    assert.strictEqual(c.tone, f.tone); assert.match(c.headline, KEEPS[r.code], `${r.code}: ${c.headline}`);
    [f, c].forEach(w => { const all = [w.label, w.headline, w.note, ...w.lines.map(l => l.text), ...w.advice, ...w.periods.map(p => p.label)].join(' '); assert.doesNotMatch(all, FORBIDDEN); assert.doesNotMatch(all, /undefined|NaN|null|\[object/); });
    // Every client period is one of the astrologer's, with the same dates.
    const key = p => +p.startDate + '-' + +p.endDate + (p.tone === 'bad'), known = new Set(f.periods.map(key)); c.periods.forEach(p => assert.ok(known.has(key(p))));
    if (r.windows.length) assert.ok(c.periods.some(p => p.tone !== 'bad')); if ((r.difficult || []).length) assert.ok(c.periods.some(p => p.tone === 'bad'));
    // Everything dropped is reported.
    const left = c.leftOut.join('\n'); (r.promise || r.natal || { bad: [] }).bad.forEach(t => assert.ok(left.includes(t)));
    if (r.worst) assert.match(left, /Least favourable/); if (r.label !== c.label) assert.ok(c.softened.some(x => x.full === r.label && x.client === c.label));
    if (id === 'operation' || id === 'illness') assert.match(c.note, /doctor/);
  });
}));
test('every verdict was exercised', () => assert.deepStrictEqual(Object.keys(KEEPS).filter(k => !seen[k]), []));
test('a shorter horizon points to later support instead of hiding it', () => {
  let n = 0; bundles.forEach(b => { const s = ED.evaluate(b, 'money', {}, { from, years: 5 }), l = ED.evaluate(b, 'money', {}, { from, years: 10 }); if (!s.windows.length && l.windows.length) { n++; assert.ok(s.later); } }); assert.ok(n > 3);
});
