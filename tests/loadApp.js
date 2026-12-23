// Loads the app's own plain <script> files into one Node context, in
// index.html order, so tests exercise the shipped code without a browser.
// Uses the built-in fallback ephemeris (agrees with Swiss Ephemeris to well
// under 0.02 degrees, which is what the tests' tolerance allows for).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const FILES = ['js/astronomy.browser.min.js', 'js/parashariTables.js', 'js/ephemeris.js', 'js/combustion.js', 'js/aspects.js', 'js/conjunctions.js',
  'js/birthChart.js', 'js/parashariCharts.js', 'js/ashtakvarga.js', 'js/divisionalCharts.js', 'js/planetaryStrength.js',
  'js/interpretations/signTraits.js', 'js/interpretations/planetTraits.js', 'js/interpretations/dignityDetails.js',
  'js/interpretations2/nakshatraTraits.js', 'js/interpretations2/ruleEngine.js', 'js/dasha/vimshottariDasha.js',
  'js/shadbala/sunTimes.js', 'js/shadbala/shadbalaEngine.js', 'js/eventDecision/eventDecisionRules.js', 'js/eventDecision/eventDecisionEngine.js', 'js/eventDecision/eventDecisionProblems.js', 'js/eventDecision/eventDecisionWording.js', 'js/liveTransit/liveTransit.js'];
module.exports = function loadApp() {
  const ctx = { console, Date, Math, Intl }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  FILES.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }));
  ctx.get = expr => vm.runInContext(expr, ctx);
  return ctx;
};
// Repeatable random adult births: [Date, latitude, longitude].
module.exports.randomBirths = function (n, seed, nowMs) {
  let s = seed; const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  return Array.from({ length: n }, () => [new Date(nowMs - (22 + rnd() * 28) * 365.25 * 864e5), 8 + rnd() * 24, 70 + rnd() * 20]);
};
