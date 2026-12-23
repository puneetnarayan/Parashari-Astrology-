// Prints cut-offs for the problem questions from random charts.
// Run one question per process to go faster: node tests/calibrate-problems.js court
const load = require('./loadApp'), app = load(), R = app.EVENT_DECISION_RULES, Y = 365.25 * 864e5, now = Date.UTC(2026, 0, 1);
const ids = process.argv[2] ? [process.argv[2]] : Object.keys(R.problemShares);
const bundles = load.randomBirths(700, 31, now).map(([d, a, b]) => app.EventDecision.buildBundle(d, a, b));
ids.forEach(id => {
  const n = [], s = [];
  bundles.forEach(b => { const r = app.EventDecision.problemRaw(b, id, {}, now, now + 10 * Y); n.push(r.natal); r.series.forEach((x, i) => { if (i % 4 === 0) s.push(x.v); }); });
  n.sort((a, b) => a - b); s.sort((a, b) => a - b); const q = R.problemShares[id], at = (a, p) => +a[Math.floor(p * a.length)].toFixed(3);
  console.log(id, `natal: { low: ${at(n, q.low)}, mid: ${at(n, q.mid)} }, hi: ${at(s, q.hi)}, lo: ${at(s, q.lo)}`);
});
