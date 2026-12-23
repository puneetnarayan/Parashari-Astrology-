// Vimshottari Dasha — the standard 120-year Parashari planetary-period
// system, computed from the Moon's nakshatra at birth, to 4 nested levels:
// Mahadasha (MD) -> Antardasha (AD) -> Pratyantardasha (PD) -> Sookshma
// Dasha (SD). Reuses existing reference data (VIMSHOTTARI_SEQUENCE,
// VIMSHOTTARI_YEARS, VIMSHOTTARI_TOTAL_YEARS, nakshatraFromLongitude from
// parashariTables.js) rather than re-deriving it — this file only adds the
// date-arithmetic (balance of the first period + proportional subdivision)
// on top of that existing table.

const VIMSHOTTARI_DASHA_LOGIC_TEXT = [
  ['Vimshottari Dasha — Logic and Sequence'],
  [''],
  ['1. The Moon\'s nakshatra at birth determines both the STARTING Mahadasha (MD) lord (that nakshatra\'s star lord, per the fixed 9-lord Vimshottari cycle already used elsewhere in this app) and how much of that first Mahadasha has already elapsed at birth: elapsed fraction = how far the Moon has traveled through that nakshatra\'s 13°20\' span.'],
  ['2. Balance of the first (birth) Mahadasha = (1 - elapsed fraction) x that lord\'s total Vimshottari years (Ketu 7, Venus 20, Sun 6, Moon 10, Mars 7, Rahu 18, Jupiter 16, Saturn 19, Mercury 17 — totaling the classical 120-year cycle). Subsequent Mahadashas follow the fixed Vimshottari sequence at their own full length, continuing until one complete 120-year cycle from birth is covered. The birth Mahadasha\'s own Antardashas are cut from its FULL length: those already finished before birth are dropped, and the one running at birth is entered part-way through.'],
  ['3. Each level is divided into 9 sub-periods (one per planet) in the SAME fixed sequence, STARTING FROM THAT PERIOD\'S OWN LORD (e.g. a Venus Mahadasha\'s Antardashas run Venus, Sun, Moon, Mars, Rahu, Jupiter, Saturn, Mercury, Ketu) — this rule is applied identically at every level: Antardasha within Mahadasha, Pratyantardasha within Antardasha, and Sookshma Dasha within Pratyantardasha. Each sub-period\'s duration = (parent period\'s years) x (sub-period lord\'s years / 120).'],
  ['4. Only Mahadasha and Antardasha (the first two levels) are computed eagerly for the whole 120-year cycle; Pratyantardasha and Sookshma Dasha (levels 3-4) are computed ON DEMAND for whichever Antardasha/Pratyantardasha the user selects in the Dasha tab, since a full eager 4-level expansion would be 9x9x9x9 = 6,561 rows.'],
  ['5. Dates are computed by simple calendar-year arithmetic from the birth UTC instant (1 year = 365.25 days) — the standard approximation used by most Vimshottari software; it is not adjusted for leap-year specifics beyond that average. "Age at start" for a period is a calendar-accurate (not 365.25-approximated) years/months/days difference from the birth instant.'],
  ['']
];

const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

function addYears(date, years) {
  return new Date(date.getTime() + years * YEAR_MS);
}

function sequenceFrom(startLord) {
  const startIndex = VIMSHOTTARI_SEQUENCE.indexOf(startLord);
  return VIMSHOTTARI_SEQUENCE.map((_, i) => VIMSHOTTARI_SEQUENCE[(startIndex + i) % 9]);
}

// Generic one-level subdivision: 9 sub-periods of `totalYears` starting from
// `startLord`, beginning at `startDate`. Used for Antardasha (from a
// Mahadasha), Pratyantardasha (from an Antardasha), and Sookshma Dasha
// (from a Pratyantardasha) alike — the classical rule is identical at
// every level.
function buildSubPeriods(startLord, totalYears, startDate) {
  const order = sequenceFrom(startLord);
  let cursor = startDate;
  return order.map(lord => {
    const years = totalYears * (VIMSHOTTARI_YEARS[lord] / VIMSHOTTARI_TOTAL_YEARS);
    const start = cursor;
    const end = addYears(start, years);
    cursor = end;
    return { lord, years, startDate: start, endDate: end };
  });
}

// moonLongitude: sidereal Moon longitude at birth. birthDateUtc: JS Date (UTC).
// Returns an array of 9 Mahadasha (MD) records covering one full 120-year
// cycle from birth, each with its own eagerly-computed antardashas (AD)
// array. Pratyantardasha/Sookshma (levels 3-4) are NOT computed here —
// call buildSubPeriods() again on demand for a selected AD/PD.
function computeVimshottariDasha(moonLongitude, birthDateUtc) {
  const nak = nakshatraFromLongitude(moonLongitude);
  if (!nak) return [];

  const firstLord = nak.starLord;
  const firstBalanceYears = (1 - nak.elapsedFraction) * VIMSHOTTARI_YEARS[firstLord];
  const order = sequenceFrom(firstLord);

  const mahadashas = [];
  let cursor = birthDateUtc;
  order.forEach((lord, i) => {
    const years = i === 0 ? firstBalanceYears : VIMSHOTTARI_YEARS[lord];
    const start = cursor;
    const end = addYears(start, years);
    cursor = end;
    // Antardashas always divide the FULL Mahadasha. For the birth Mahadasha
    // that means dividing from its notional (pre-birth) start and dropping
    // the antardashas that had already finished at birth — not squeezing all
    // nine into the remaining balance. The antardasha running at birth keeps
    // its true start and full length (so its own sub-periods divide
    // correctly), which means its startDate can be earlier than birth.
    const fullYears = VIMSHOTTARI_YEARS[lord];
    const antardashas = i === 0
      ? buildSubPeriods(lord, fullYears, addYears(end, -fullYears)).filter(ad => ad.endDate > birthDateUtc)
      : buildSubPeriods(lord, fullYears, start);
    antardashas[antardashas.length - 1].endDate = end; // absorb millisecond rounding
    mahadashas.push({ lord, years, startDate: start, endDate: end, antardashas });
  });
  return mahadashas;
}

// Index of the period in `periods` that contains `atDate` (defaults to
// now), or -1 if none does (e.g. before birth or after the 120-year span).
function findCurrentIndex(periods, atDate) {
  const when = atDate || new Date();
  return periods.findIndex(p => when >= p.startDate && when < p.endDate);
}

// True when two consecutive sub-periods carry the same grade, stage/event and
// transit support, so merging them into one displayed window keeps that
// window's single label true for its whole length. (Previously windows were
// merged regardless, and the first sub-period's label was shown for all.)
function sameWindowCharacter(a, b) {
  const label = v => (v && typeof v === 'object' ? (v.label || v.name || '') : (v || ''));
  const keys = ['strength', 'qualification', 'support', 'evidence', 'confidence', 'stage', 'event', 'eventType', 'convergenceScore'];
  if (keys.some(k => label(a[k]) !== label(b[k]))) return false;
  const active = (w, body) => !!(w.transit && w.transit[body] && w.transit[body].active);
  return active(a, 'jupiter') === active(b, 'jupiter') && active(a, 'saturn') === active(b, 'saturn');
}

// Calendar-accurate (not 365.25-approximated) age at `atDate`, relative to
// `birthDateUtc`, as { years, months, days }.
function ageAt(birthDateUtc, atDate) {
  let years = atDate.getUTCFullYear() - birthDateUtc.getUTCFullYear();
  let months = atDate.getUTCMonth() - birthDateUtc.getUTCMonth();
  let days = atDate.getUTCDate() - birthDateUtc.getUTCDate();
  if (days < 0) {
    months -= 1;
    const daysInPrevMonth = new Date(Date.UTC(atDate.getUTCFullYear(), atDate.getUTCMonth(), 0)).getUTCDate();
    days += daysInPrevMonth;
  }
  if (months < 0) { years -= 1; months += 12; }
  return { years, months, days };
}

if (typeof module !== 'undefined') {
  module.exports = { VIMSHOTTARI_DASHA_LOGIC_TEXT, computeVimshottariDasha, buildSubPeriods, findCurrentIndex, sameWindowCharacter, ageAt };
}
