// Prints promise cut-offs for eventDecisionRules.js from random charts.
// Run a few questions per process to go faster: node tests/calibrate-promise.js job,love
const load = require('./loadApp'), app = load();
const now = Date.UTC(2026, 0, 1), births = load.randomBirths(1500, 99, now), R = app.EVENT_DECISION_RULES;
const scores = {}; (process.argv[2] ? process.argv[2].split(',') : Object.keys(R.events)).forEach(k => { scores[k] = []; });
births.forEach(([d, la, lo]) => {
  const b = app.EventDecision.buildBundle(d, la, lo);
  Object.keys(scores).forEach(k => scores[k].push(app.EventDecision.evaluate(b, k, {}, { from: new Date(now), years: 0.1 }).promise.score));
});
for (const k in scores) {
  const a = scores[k].sort((x, y) => x - y), c = {};
  for (const [n, share] of Object.entries(R.calibrationShares[k])) c[n] = +a[Math.floor(share * a.length)].toFixed(3);
  console.log(k, JSON.stringify(c), 'range', a[0].toFixed(2), a[a.length - 1].toFixed(2));
}
