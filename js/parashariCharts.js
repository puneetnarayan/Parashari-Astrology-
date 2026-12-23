// D1 (Rasi) and D9 (Navamsa) chart data builders + South/North Indian
// rendering. D1 here is WHOLE-SIGN houses from the Ascendant's sign — house 1
// = Ascendant's sign, house 2 = next sign, etc. — the classical Parashari
// house convention, NOT Placidus cuspal houses (deliberately different from
// the sibling KP app, which is Placidus-based). The D9 navamsa formula and
// the South/North Indian rendering technique (including the D9
// degree-rescaling trick) are ported from that app's vedicCharts.js since
// that pure math/display logic is identical across techniques.

const PARASHARI_CHARTS_LOGIC_TEXT = [
  ['D1 / D9 Charts — Logic and Sequence'],
  [''],
  ['1. Two selectable layouts: SOUTH INDIAN — a fixed 4x4 grid where each of the 12 signs always sits in the same cell; sign positions never rotate, only which house number lands in each sign changes. NORTH INDIAN — a diamond-in-square divided into 12 house-shaped regions in fixed screen positions (house 1 always the top diamond, proceeding anti-clockwise); house positions never rotate, and the sign written inside each house rotates with the Ascendant.'],
  ['2. D1 (Rasi) Chart — WHOLE-SIGN houses: house 1 is the Ascendant\'s own sign, house 2 is the next sign forward, and so on through house 12 — the classical Parashari house convention (distinct from Placidus cuspal houses). South Indian places each planet in its natal sign\'s fixed cell; North Indian places each planet in its natal house\'s fixed position, with the sign label per house derived the same whole-sign way.'],
  ['3. D9 (Navamsa) Chart: each 30° sign divides into 9 equal parts of 3°20\' (a "navamsa"). Which sign a planet\'s navamsa falls in depends on the classical rule: for a movable sign (Aries/Cancer/Libra/Capricorn), navamsa counting starts from that same sign; for a fixed sign (Taurus/Leo/Scorpio/Aquarius), counting starts from the 9th sign from it; for a dual sign (Gemini/Virgo/Sagittarius/Pisces), counting starts from the 5th sign from it. South Indian places each planet directly in its resulting navamsa sign\'s fixed cell. North Indian first derives a "Navamsa Ascendant" (the natal Ascendant\'s own navamsa sign), then places each planet\'s house by counting whole signs forward from that Navamsa Ascendant.'],
  ['4. D9 degree shown: the planet\'s position WITHIN its 3°20\' navamsa part is rescaled proportionally to a full 0-30° span, becoming its degree within the resulting D9 sign — the standard way a divisional chart\'s own internal degree is derived, not the natal D1 degree.'],
  ['5. Every planet in every chart cell shows its exact degree-minute-second position (D1: the natal degree within its sign; D9: the rescaled D9-internal degree above), not just a sign/planet abbreviation.'],
  ['6. Native and current planets (live): one larger chart with whole-sign houses from the native\'s own Ascendant. The native\'s planets are plain coloured text; the planets as they are in the sky at this moment are in the same colours inside a thin grey box. Positions are recalculated every second while the chart is on screen, using the time on your device. With "Show degree scale" ticked, each house carries a 0 to 30 degree line and every planet is marked at its own degree on it; the line follows the order of the signs, so a planet leaving one house at 30 enters the next at 0. "Show aspects (drishti)" draws an arrow from each planet to every house it aspects, by the same rules as the rest of the app (7th for all; also 4th and 8th for Mars, 5th and 9th for Jupiter, 3rd and 10th for Saturn). Solid arrows are the native\'s planets and dashed arrows are the current planets; they stay faint until you point at a planet, which highlights its own aspects. Clicking the planet locks the highlight; clicking anywhere else releases it. R marks a retrograde planet (Rahu and Ketu are always retrograde, so they are not marked).']
];

const SOUTH_INDIAN_GRID = [
  'Pisces', 'Aries', 'Taurus', 'Gemini',
  'Aquarius', null, null, 'Cancer',
  'Capricorn', null, null, 'Leo',
  'Sagittarius', 'Scorpio', 'Libra', 'Virgo'
];

// Houses run ANTI-CLOCKWISE from the top diamond: 2nd at top left, 4th on the
// left, 7th at the bottom, 10th on the right (tests/chart-layout.test.js).
const NORTH_INDIAN_HOUSES = [
  { house: 1, points: '150,0 75,75 150,150 225,75', shape: 'diamond', center: [150, 75] },
  { house: 2, points: '150,0 0,0 75,75', shape: 'top', center: [75, 0] },
  { house: 3, points: '0,0 0,150 75,75', shape: 'left', center: [0, 75] },
  { house: 4, points: '0,150 75,225 150,150 75,75', shape: 'diamond', center: [75, 150] },
  { house: 5, points: '0,150 0,300 75,225', shape: 'left', center: [0, 225] },
  { house: 6, points: '0,300 150,300 75,225', shape: 'bottom', center: [75, 300] },
  { house: 7, points: '150,300 225,225 150,150 75,225', shape: 'diamond', center: [150, 225] },
  { house: 8, points: '150,300 300,300 225,225', shape: 'bottom', center: [225, 300] },
  { house: 9, points: '300,300 300,150 225,225', shape: 'right', center: [300, 225] },
  { house: 10, points: '300,150 225,75 150,150 225,225', shape: 'diamond', center: [225, 150] },
  { house: 11, points: '300,150 300,0 225,75', shape: 'right', center: [300, 75] },
  { house: 12, points: '300,0 150,0 225,75', shape: 'top', center: [225, 0] }
];

// Where to write inside a house: the sign name, then one slot per planet,
// stacked in rows that fit the house shape so text never overlaps or leaves it.
// itemWidth / rowStep are sizes at scale 1; scale shrinks for crowded houses.
function northIndianSlots(h, count, itemWidth, rowStep) {
  const [cx, cy] = h.center;
  const x = h.shape === 'left' ? 21 : h.shape === 'right' ? 279 : cx;
  const signY = h.shape === 'top' ? 13 : h.shape === 'bottom' ? 293 : h.shape === 'diamond' ? cy - 30 : cy - 24;
  let inset = 21; // side houses: distance of the text's centre from the outer wall
  const widthAt = y => (h.shape === 'top' ? 150 - 2 * y : h.shape === 'bottom' ? 150 - 2 * (300 - y) : h.shape === 'diamond' ? 150 - 2 * Math.abs(y - cy) : 2 * (75 - Math.abs(y - cy) - inset));
  const dir = h.shape === 'bottom' ? -1 : 1, limit = h.shape === 'diamond' ? 2 : h.shape === 'top' || h.shape === 'bottom' ? 3 : 1;
  for (let scale = 1; ; scale -= 0.1) {
    const w = itemWidth * scale, step = rowStep * scale, rows = [];
    inset = Math.max(21, w / 2 + 2);
    for (let k = 0, room = 0; k < 14 && room < count; k++) {
      const y = signY + dir * (14 + k * step), cap = Math.min(limit, Math.floor(Math.min(widthAt(y), widthAt(y - step * 0.7)) / w));
      if (cap < 1) break;
      rows.push({ y, n: Math.min(cap, count - room) }); room += rows[rows.length - 1].n;
    }
    if (rows.reduce((s, r) => s + r.n, 0) >= count || scale < 0.45) {
      const slots = [], mid = h.shape === 'left' ? inset : h.shape === 'right' ? 300 - inset : x;
      rows.sort((a, b) => a.y - b.y).forEach(r => { for (let i = 0; i < r.n; i++) slots.push([mid + (i - (r.n - 1) / 2) * w, r.y]); });
      return { sign: [x, signY], slots, scale };
    }
  }
}

// Classical Navamsa (D9) position: which sign it falls in, plus a synthetic
// 0-360° "D9 longitude" for DMS display within that D9 sign.
function navamsaPosition(longitude) {
  const lon = normalizeDegrees(longitude);
  const signIndex = Math.floor(lon / 30);
  const sign = SIGNS[signIndex];
  const degInSign = lon % 30;
  const partSize = 30 / 9;
  const navamsaPart = Math.floor(degInSign / partSize);
  const remainderInPart = degInSign - navamsaPart * partSize;
  const scaledDegree = remainderInPart * 9;

  let startIndex;
  if (MOVABLE_SIGNS.includes(sign)) startIndex = signIndex;
  else if (FIXED_SIGNS.includes(sign)) startIndex = (signIndex + 8) % 12;
  else startIndex = (signIndex + 4) % 12; // dual sign

  const resultSignIndex = (startIndex + navamsaPart) % 12;
  return { sign: SIGNS[resultSignIndex], longitude: resultSignIndex * 30 + scaledDegree };
}

function navamsaSign(longitude) {
  return navamsaPosition(longitude).sign;
}

// Whole-sign house-1-from-ascendant offset: house N's sign = ascendantSignIndex + (N-1), wrapped.
function wholeSignHouseOf(signIndex, ascendantSignIndex) {
  return ((signIndex - ascendantSignIndex + 12) % 12) + 1;
}

// { sign: [{name, longitude}] } for D1, South Indian (position by sign only).
// ascendantLongitude adds the Ascendant (As), which marks house 1 in a fixed-sign layout.
function buildD1ChartData(planets, ascendantLongitude) {
  const bySign = {};
  SIGNS.forEach(s => { bySign[s] = []; });
  if (typeof ascendantLongitude === 'number') bySign[SIGNS[Math.floor(normalizeDegrees(ascendantLongitude) / 30)]].push({ name: 'As', longitude: ascendantLongitude });
  planets.forEach(p => {
    if (p.sign && bySign[p.sign]) bySign[p.sign].push({ name: p.name, longitude: p.longitude });
  });
  return bySign;
}

// { sign: [{name, longitude: <synthetic D9 longitude>}] } for D9, South Indian.
function buildD9ChartData(planets, ascendantLongitude) {
  const bySign = {};
  SIGNS.forEach(s => { bySign[s] = []; });
  const skipped = [];
  if (typeof ascendantLongitude === 'number') { const a = navamsaPosition(ascendantLongitude); bySign[a.sign].push({ name: 'As', longitude: a.longitude }); }
  planets.forEach(p => {
    const lon = p.longitude;
    if (typeof lon !== 'number' || isNaN(lon)) { skipped.push(p.name); return; }
    const nav = navamsaPosition(lon);
    bySign[nav.sign].push({ name: p.name, longitude: nav.longitude });
  });
  return { bySign, skipped };
}

// D1, North Indian: whole-sign houses from the Ascendant's sign.
// ascendantLongitude: the Ascendant's sidereal longitude (0-360).
function buildD1NorthIndian(planets, ascendantLongitude) {
  const ascSignIndex = Math.floor(normalizeDegrees(ascendantLongitude) / 30);
  const byHouse = {};
  for (let h = 1; h <= 12; h++) byHouse[h] = { signIndex: (ascSignIndex + h - 1) % 12, planets: [] };
  planets.forEach(p => {
    if (typeof p.longitude !== 'number') return;
    const signIndex = Math.floor(normalizeDegrees(p.longitude) / 30);
    const house = wholeSignHouseOf(signIndex, ascSignIndex);
    byHouse[house].planets.push({ name: p.name, longitude: p.longitude });
  });
  return byHouse;
}

// D9, North Indian: derive the Navamsa Ascendant (D9 sign of the natal
// Ascendant's own longitude), then place each planet's navamsa sign as a
// house counted forward from that Navamsa Ascendant.
function buildD9NorthIndian(planets, ascendantLongitude) {
  const navAscSignIndex = SIGNS.indexOf(navamsaSign(ascendantLongitude));
  const byHouse = {};
  for (let h = 1; h <= 12; h++) byHouse[h] = { signIndex: (navAscSignIndex + h - 1) % 12, planets: [] };
  const skipped = [];
  planets.forEach(p => {
    const lon = p.longitude;
    if (typeof lon !== 'number' || isNaN(lon)) { skipped.push(p.name); return; }
    const nav = navamsaPosition(lon);
    const signIndex = SIGNS.indexOf(nav.sign);
    const house = wholeSignHouseOf(signIndex, navAscSignIndex);
    byHouse[house].planets.push({ name: p.name, longitude: nav.longitude });
  });
  return { byHouse, skipped, navAscSignIndex };
}

if (typeof module !== 'undefined') {
  module.exports = {
    PARASHARI_CHARTS_LOGIC_TEXT, SOUTH_INDIAN_GRID, NORTH_INDIAN_HOUSES, northIndianSlots,
    navamsaSign, navamsaPosition, wholeSignHouseOf,
    buildD1ChartData, buildD9ChartData, buildD1NorthIndian, buildD9NorthIndian
  };
}
