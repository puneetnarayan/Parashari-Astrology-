/* =========================================================
   EVENT DECISION — pure calculation engine.
   Unlike the older per-event timing tabs, this engine can say no: a weak
   natal promise blocks or downgrades the answer, contrary evidence
   subtracts, and a window needs BOTH dasha permission and a joint
   Jupiter + Saturn transit.

   evaluate(bundle, eventId, facts, opts) takes everything as arguments and
   reads no global state, so it can be tested and back-tested directly.
   bundle = { chart, dasha, shadbala, ashtakvarga }
   opts   = { from: Date, years: Number }
   ========================================================= */
window.EventDecision = (function () {
  const NS = {};
  const R = () => window.EVENT_DECISION_RULES;
  const DAY = 864e5, YEAR = 365.25 * DAY;
  const KENDRA_TRIKONA = [1, 4, 5, 7, 9, 10], DUSTHANA = [6, 8, 12];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  NS.ordinal = ordinal;

  const signIdx = lon => Math.floor(normalizeDegrees(lon) / 30) % 12;
  const aspects = (name, from, to) => (ASPECT_OFFSETS[name] || ASPECT_OFFSETS.default).some(o => (from + o - 1) % 12 === to);
  const influences = (name, from, to) => from === to || aspects(name, from, to);
  const houseFrom = (ref, sign) => ((sign - ref + 12) % 12) + 1;

  // --- Bundle for an arbitrary birth instant (used for the +/- 5 minute check) ---
  NS.buildBundle = function (birthUtc, lat, lon) {
    const c = generateBirthChart(birthUtc, lat, lon);
    const chart = Object.assign({}, c, { birthUtc, latitude: lat, longitude: lon });
    let shadbala = null;
    try { shadbala = computeShadbala(chart, lat, lon); } catch (e) { /* optional evidence */ }
    return {
      chart, shadbala,
      dasha: computeVimshottariDasha(c.planets.find(p => p.name === 'Moon').longitude, birthUtc),
      ashtakvarga: computeAshtakvarga(c.planets, c.ascendant.longitude)
    };
  };

  function context(bundle) {
    const byName = {};
    bundle.chart.planets.forEach(p => { byName[p.name] = Object.assign({ s: signIdx(p.longitude) }, p); });
    const sun = byName.Sun, moon = byName.Moon;
    const waxing = normalizeDegrees(moon.longitude - sun.longitude) < 180;
    const mercuryAfflicted = ['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'].some(n => byName[n].s === byName.Mercury.s && n !== 'Sun');
    const benefic = n => n === 'Jupiter' || n === 'Venus' || (n === 'Moon' && waxing) || (n === 'Mercury' && !mercuryAfflicted);
    const cancelled = {};
    neechaBhangaCheck(bundle.chart.planets, bundle.chart.ascendant.sign).forEach(x => { cancelled[x.planet] = x.conditionsMet.length > 0; });
    return { bundle, byName, benefic, cancelled, asc: signIdx(bundle.chart.ascendant.longitude), moonSign: moon.s, all: Object.values(byName) };
  }

  const lordOf = signIndex => SIGN_LORD[SIGNS[signIndex % 12]];

  function dignityScore(name, sign, deg, cancelled) {
    if (name === 'Rahu' || name === 'Ketu') return [0, null];
    const d = detailedDignity(name, SIGNS[sign], deg);
    if (d.tier === 'Exalted') return [1, 'exalted'];
    if (d.tier === 'Moolatrikona') return [0.85, 'in moolatrikona'];
    if (d.tier === 'Own Sign') return [0.75, 'in its own sign'];
    if (d.tier === 'Debilitated') return cancelled ? [-0.2, 'debilitated, with cancellation'] : [-1, 'debilitated'];
    if (d.signRelation === 'Friend') return [0.25, 'in a friend\'s sign'];
    if (d.signRelation === 'Enemy') return [-0.25, 'in an enemy\'s sign'];
    return [0, 'in a neutral sign'];
  }

  // Strength of a planet, -1..+1, houses counted from `ref`.
  function planetStrength(cx, name, ref) {
    const p = cx.byName[name], good = [], bad = [];
    let v = 0;
    const add = (x, text) => { v += x; if (text) (x > 0 ? good : bad).push(text); };
    const [ds, dt] = dignityScore(name, p.s, normalizeDegrees(p.longitude) % 30, cx.cancelled[name]);
    add(ds * 0.5, dt && ds ? `${name} is ${dt} (${SIGNS[p.s]})` : null);
    const h = houseFrom(ref, p.s);
    if (KENDRA_TRIKONA.includes(h)) add(0.2, `${name} is well placed in the ${ordinal(h)} house`);
    else if (h === 11) add(0.1, `${name} is in the 11th house of gains`);
    else if (DUSTHANA.includes(h)) add(ds >= 0.75 ? -0.05 : -0.25, `${name} is in the ${ordinal(h)} house, a difficult placement`);
    if (p.combust) add(-0.25, `${name} is combust (too close to the Sun)`);
    const sb = cx.bundle.shadbala && cx.bundle.shadbala.planets && cx.bundle.shadbala.planets[name];
    if (sb && sb.ratio >= 1.15) add(0.12, `${name} has good Shadbala`);
    if (sb && sb.ratio < 0.85) add(-0.12, `${name} has low Shadbala`);
    let inf = 0; const b = [], m = [];
    cx.all.forEach(o => {
      if (o.name === name || !influences(o.name, o.s, p.s)) return;
      if (cx.benefic(o.name)) { inf += 0.12; b.push(o.name); } else { inf -= 0.1; m.push(o.name); }
    });
    v += clamp(inf, -0.3, 0.3);
    if (b.length) good.push(`${name} is supported by ${b.join(', ')}`);
    if (m.length) bad.push(`${name} is afflicted by ${m.join(', ')}`);
    return { v: clamp(v, -1, 1), good, bad };
  }

  // Strength of a house, -1..+1.
  function houseStrength(cx, sign, label, skip) {
    const good = [], bad = []; let v = 0; const b = [], m = [];
    const lord = lordOf(sign);
    cx.all.forEach(o => {
      if (o.name === skip || !influences(o.name, o.s, sign)) return;
      const w = o.s === sign ? 0.28 : 0.18;
      if (o.name === lord) { v += 0.3; good.push(`${lord} protects its own house (the ${label})`); }
      else if (cx.benefic(o.name)) { v += w; b.push(o.name); } else { v -= w; m.push(o.name); }
    });
    if (b.length) good.push(`Benefic influence on the ${label}: ${b.join(', ')}`);
    if (m.length) bad.push(`Malefic influence on the ${label}: ${m.join(', ')}`);
    const sav = cx.bundle.ashtakvarga && cx.bundle.ashtakvarga.sav[sign];
    if (sav >= 30) { v += 0.15; good.push(`The ${label} has ${sav} Sarvashtakavarga points (strong)`); }
    else if (sav <= 24) { v -= 0.15; bad.push(`The ${label} has only ${sav} Sarvashtakavarga points (weak)`); }
    return { v: clamp(v, -1, 1), good, bad };
  }

  function vargaView(cx, key) {
    const pos = {}; cx.all.forEach(p => { const x = vargaPosition(p.longitude, key); pos[p.name] = { s: signIdx(x.longitude), deg: normalizeDegrees(x.longitude) % 30 }; });
    return { asc: signIdx(vargaPosition(cx.bundle.chart.ascendant.longitude, key).longitude), pos };
  }

  // --- STEP 2: natal promise ---
  function assessPromise(cx, ev, house, karakas) {
    const W = R().promiseWeights, L = R().lensWeights, good = [], bad = [];
    const take = (x, prefix) => { good.push(...x.good.map(t => prefix + t)); bad.push(...x.bad.map(t => prefix + t)); return x.v; };
    const k = karakas.map(n => take(planetStrength(cx, n, cx.asc), '')).reduce((a, b) => a + b, 0) / karakas.length;
    // From the Moon, the Moon itself is the reference point (it always aspects its own 7th), so it is not evidence.
    const lens = (ref, prefix, name) => {
      const sign = (ref + house - 1) % 12, lord = lordOf(sign);
      const h = take(houseStrength(cx, sign, `${ordinal(house)} house${name}`, prefix ? 'Moon' : null), prefix);
      const seen = prefix === '' && karakas.includes(lord);
      const l = seen ? planetStrength(cx, lord, ref).v : take(planetStrength(cx, lord, ref), prefix);
      return (W.house * h + W.lord * l) / (W.house + W.lord);
    };
    const lagna = lens(cx.asc, '', ''), moon = cx.moonSign === cx.asc ? lagna : lens(cx.moonSign, 'From the Moon: ', '');
    // Varga: its house lord, the birth-chart lord and the karakas, judged in the varga.
    const vv = vargaView(cx, ev.varga), vSign = (vv.asc + house - 1) % 12;
    const names = Array.from(new Set([lordOf(vSign), lordOf(cx.asc + house - 1), ...karakas]));
    let vs = 0;
    names.forEach(n => {
      const [ds, dt] = dignityScore(n, vv.pos[n].s, vv.pos[n].deg, false);
      const h = houseFrom(vv.asc, vv.pos[n].s);
      const x = ds * 0.7 + (KENDRA_TRIKONA.includes(h) ? 0.3 : DUSTHANA.includes(h) ? -0.35 : 0);
      vs += x;
      if (x >= 0.4) good.push(`In ${ev.varga}, ${n} is ${dt || 'placed'} in the ${ordinal(h)} house`);
      if (x <= -0.3) bad.push(`In ${ev.varga}, ${n} is ${dt || 'placed'} in the ${ordinal(h)} house`);
    });
    const varga = clamp(vs / names.length, -1, 1);
    const core = L.lagna * lagna + L.moon * moon;
    const score = (W.house + W.lord) * core + W.karaka * k + W.varga * varga;
    const c = ev.cutoffs;
    let level = score <= c.denied ? 'denied' : score <= c.weak ? 'weak' : score <= c.delayed ? 'delayed' : 'promised';
    // One weak area alone never denies an event: Lagna, Moon and varga must all be poor.
    if (level === 'denied' && !(lagna < 0 && moon < 0 && varga < 0)) level = 'weak';
    const sSat = cx.byName.Saturn.s, hSign = (cx.asc + house - 1) % 12, hl = lordOf(hSign);
    if (hl !== 'Saturn' && (influences('Saturn', sSat, hSign) || influences('Saturn', sSat, cx.byName[hl].s))) {
      bad.push(`Saturn influences the ${ordinal(house)} house or its lord: a classical sign of delay`);
      if (level === 'promised') level = 'delayed';
    }
    return { level, score, parts: { lagna, moon, karaka: k, varga }, good: Array.from(new Set(good)), bad: Array.from(new Set(bad)) };
  }

  // --- STEP 3: which planets can give, support or oppose the event ---
  function significators(cx, ev, house, karakas, support, contrary) {
    const why = {}; const primary = new Set(), secondary = new Set(), against = new Set();
    const put = (set, n, text) => { if (!set.has(n)) set.add(n); (why[n] = why[n] || []).push(text); };
    const hs = h => (cx.asc + h - 1) % 12;
    const lord = lordOf(hs(house)), hn = `${ordinal(house)} house`;
    put(primary, lord, `lord of the ${hn}`);
    cx.all.forEach(p => {
      if (p.s === hs(house)) put(primary, p.name, `placed in the ${hn}`);
      else if (p.name !== lord && p.s === cx.byName[lord].s) put(primary, p.name, `conjunct the ${hn} lord`);
      if ((p.name === 'Rahu' || p.name === 'Ketu') && lordOf(p.s) === lord && !primary.has(p.name)) put(primary, p.name, `acts for ${lord}, the ${hn} lord`);
    });
    karakas.forEach(n => put(secondary, n, `natural significator of ${ev.eventPhrase}`));
    support.forEach(h => {
      put(secondary, lordOf(hs(h)), `lord of the supporting ${ordinal(h)} house`);
    });
    put(secondary, lordOf(cx.moonSign + house - 1), `lord of the ${hn} from the Moon`);
    const vv = vargaView(cx, ev.varga);
    put(secondary, lordOf(vv.asc + house - 1), `lord of the ${hn} in ${ev.varga}`);
    contrary.forEach(h => { const n = lordOf(hs(h)); if (!primary.has(n)) put(against, n, `lord of the opposing ${ordinal(h)} house`); });
    return { primary, secondary, against, why };
  }

  function dashaScore(sig, md, ad, pd) {
    const { primary: P, secondary: S, against: A } = sig;
    const has = n => P.has(n) || S.has(n);
    const permitted = (P.has(md) || P.has(ad)) && has(ad) && has(pd);
    let v = 0;
    [[md, 1.5], [ad, 2], [pd, 1]].forEach(([n, w]) => {
      if (P.has(n)) v += w; else if (S.has(n)) v += w * 0.5;
      if (A.has(n)) v -= w * 0.5;
    });
    return { permitted, v };
  }

  // Jupiter and Saturn sign positions by day number, shared by every chart.
  const transitCache = new Map();
  function transitSigns(t) {
    const key = Math.round(t / DAY);
    let x = transitCache.get(key);
    if (!x) {
      const d = new Date(key * DAY);
      x = [signIdx(computeSingleLongitude('Jupiter', d)), signIdx(computeSingleLongitude('Saturn', d))];
      if (transitCache.size > 20000) transitCache.clear();
      transitCache.set(key, x);
    }
    return x;
  }

  // --- STEP 4: joint Jupiter + Saturn trigger ---
  function transitScore(cx, house, t) {
    const [j, s] = transitSigns(t);
    const hSign = (cx.asc + house - 1) % 12, lSign = cx.byName[lordOf(hSign)].s;
    const jh = influences('Jupiter', j, hSign), jl = influences('Jupiter', j, lSign);
    const sh = influences('Saturn', s, hSign), sl = influences('Saturn', s, lSign);
    const active = (jh || jl) && (sh || sl);
    let v = active ? 1.5 : 0;
    if ((jh && sh) || (jl && sl)) v += 1;
    const bav = cx.bundle.ashtakvarga && cx.bundle.ashtakvarga.bav;
    let jb = null, sb = null;
    if (bav) {
      jb = bav.Jupiter[j]; sb = bav.Saturn[s];
      v += jb >= 5 ? 0.5 : jb <= 3 ? -0.5 : 0; v += sb >= 4 ? 0.5 : sb <= 2 ? -0.5 : 0;
    }
    const mSign = (cx.moonSign + house - 1) % 12;
    if (influences('Jupiter', j, mSign)) v += 0.5;
    return { active, v, j, s, jb, sb, jh, jl, sh, sl };
  }

  function scan(cx, sig, house, from, to) {
    const cfg = R(), step = cfg.scanStepDays * DAY, wins = []; let cur = null; const adScores = [];
    cx.bundle.dasha.forEach(md => {
      if (+md.endDate <= from || +md.startDate >= to) return;
      md.antardashas.forEach(ad => {
        const a0 = Math.max(+ad.startDate, from), a1 = Math.min(+ad.endDate, to);
        if (a1 <= a0) return;
        const pds = buildSubPeriods(ad.lord, ad.years, ad.startDate); let tot = 0;
        pds.forEach(pd => {
          const p0 = Math.max(+pd.startDate, a0), p1 = Math.min(+pd.endDate, a1);
          if (p1 <= p0) return;
          const d = dashaScore(sig, md.lord, ad.lord, pd.lord);
          tot += d.v * (p1 - p0);
          for (let t = p0; t < p1; t += step) {
            const e = Math.min(t + step, p1), tr = transitScore(cx, house, (t + e) / 2), score = d.v + tr.v;
            if (d.permitted && tr.active && score >= cfg.minWindowScore) {
              const seg = { t, e, score, md: md.lord, ad: ad.lord, pd: pd.lord, tr };
              if (cur && cur.end >= t - cfg.joinGapDays * DAY && cur.md === md.lord && cur.ad === ad.lord) { cur.end = e; cur.segs.push(seg); }
              else { cur = { start: t, end: e, md: md.lord, ad: ad.lord, segs: [seg] }; wins.push(cur); }
            }
          }
        });
        adScores.push({ md: md.lord, ad: ad.lord, start: a0, end: a1, v: tot / (a1 - a0) });
      });
    });
    const out = wins.filter(w => w.end - w.start >= cfg.minWindowDays * DAY).map(w => {
      const dur = w.segs.reduce((s, x) => s + (x.e - x.t), 0), avg = w.segs.reduce((s, x) => s + x.score * (x.e - x.t), 0) / dur;
      const peak = w.segs.reduce((a, b) => (b.score > a.score ? b : a));
      return { startDate: new Date(w.start), endDate: new Date(w.end), mahadasha: w.md, antardasha: w.ad,
        pratyantars: Array.from(new Set(w.segs.map(x => x.pd))), score: avg, peakScore: peak.score, peak,
        grade: avg >= cfg.strongWindowScore ? 'Strong' : 'Moderate' };
    });
    return { windows: out, adScores };
  }

  function explainWindow(cx, sig, house, w) {
    const why = [], role = n => (sig.why[n] || []).join('; ');
    why.push(`${w.mahadasha} mahadasha${role(w.mahadasha) ? ` (${role(w.mahadasha)})` : ' (no direct link, so the antardasha carries the result)'}.`);
    why.push(`${w.antardasha} antardasha (${role(w.antardasha)}).`);
    const t = w.peak.tr, hn = `${ordinal(house)} house`;
    const target = (h, l) => (h && l ? `the ${hn} and its lord` : h ? `the ${hn}` : `the ${hn} lord`);
    why.push(`Jupiter in ${SIGNS[t.j]} activates ${target(t.jh, t.jl)}; Saturn in ${SIGNS[t.s]} activates ${target(t.sh, t.sl)}.`);
    const against = [];
    [w.mahadasha, w.antardasha].forEach(n => { if (sig.against.has(n)) against.push(`${n} also rules an opposing house (${role(n)}).`); });
    if (t.jb !== null && t.jb <= 3) against.push(`Jupiter has only ${t.jb} Ashtakavarga points in ${SIGNS[t.j]}, so its help is reduced.`);
    if (t.sb !== null && t.sb <= 2) against.push(`Saturn has only ${t.sb} Ashtakavarga points in ${SIGNS[t.s]}, so expect strain.`);
    return Object.assign({}, w, { why, against });
  }

  // --- STEP 1: applicability ---
  function applicability(eventId, facts, birth, from) {
    const now = (from - birth) / YEAR, sex = facts.sex || '';
    if (eventId === 'marriage') {
      if (facts.maritalStatus === 'married') return { stop: 'The client is already married, so a marriage date does not apply.' };
      return { minAge: sex === 'Female' ? 18 : 21, maxAge: 90, note: sex ? null : 'Sex not given: the legal minimum age of 21 was used, and Jupiter was not counted as a significator of the husband.' };
    }
    if (eventId === 'child') {
      const maxAge = sex === 'Male' ? 70 : 50;
      if (now > maxAge) return { stop: `At age ${Math.floor(now)} a childbirth prediction does not apply.` };
      return { minAge: sex === 'Male' ? 21 : 18, maxAge, note: sex ? null : 'Sex not given: childbearing age was limited to 18-50.' };
    }
    const ev = R().events[eventId], maxAge = ev.maxAge || 95;
    if (eventId === 'love' && facts.maritalStatus === 'married') return { stop: 'The client is married, so a new relationship is not read. For trouble in the marriage, open the separation question.' };
    if (eventId === 'promotion' && ['unemployed', 'business'].includes(facts.work)) return { stop: 'A promotion needs a job. Open the new job or business question instead.' };
    if (eventId === 'business' && facts.work === 'business') return { stop: 'The client already runs a business.' };
    if (eventId === 'sale' && facts.owns === 'no') return { stop: 'The client does not own a property to sell.' };
    if (now > maxAge) return { stop: `At age ${Math.floor(now)} this question does not apply.` };
    return { minAge: ev.minAge === undefined ? 18 : ev.minAge, maxAge, note: null };
  }

  const VERDICTS = {
    na: { label: 'Does not apply', tone: 'neutral' },
    denied: { label: 'Not indicated', tone: 'bad' },
    unlikely: { label: 'Unlikely', tone: 'bad' },
    notNow: { label: 'Not in this period', tone: 'bad' },
    delayed: { label: 'Yes, with delay', tone: 'neutral' },
    yes: { label: 'Yes', tone: 'good' }
  };

  NS.evaluate = function (bundle, eventId, facts, opts) {
    facts = facts || {}; opts = opts || {};
    if (R().problems[eventId]) return NS.evaluateProblem(bundle, eventId, facts, opts); // eventDecisionProblems.js
    const ev = R().events[eventId], birth = +bundle.chart.birthUtc;
    const from = +(opts.from || new Date()), years = opts.years || 10;
    const base = { eventId, event: ev, facts, years, from: new Date(from), horizonEnd: new Date(from + years * YEAR), windows: [], notes: [] };
    const finish = (code, extra) => Object.assign(base, { code }, VERDICTS[code], extra);
    const app = applicability(eventId, facts, birth, from);
    if (app.stop) return finish('na', { headline: app.stop });
    if (app.note) base.notes.push(app.note);

    const childNo = eventId === 'child' ? clamp((Number(facts.children) || 0) + 1, 1, 4) : 1;
    const visit = eventId === 'abroad' && facts.purpose === 'visit' ? ev.visit : null;
    const house = eventId === 'child' ? [5, 7, 9, 11][childNo - 1] : (visit || ev).house;
    if (eventId === 'abroad') base.notes.push(visit ? 'A visit is read from the 9th house (long journeys).' : 'Living abroad is read from the 12th house (away from home).');
    if (childNo > 1) base.notes.push(`Child number ${childNo} is read from the ${ordinal(house)} house.`);
    if (eventId === 'marriage' && (facts.maritalStatus === 'divorced' || facts.maritalStatus === 'widowed')) base.notes.push('Remarriage is read from the 7th house, as for a first marriage. Schools differ on this.');
    const karakas = facts.sex === 'Female' && ev.karakasFemale ? ev.karakasFemale : ev.karakas;
    let support = (visit || ev).support.filter(h => h !== house), contrary = ev.contrary.filter(h => h !== house);
    if (eventId === 'property' && facts.funding === 'loan') { support = support.concat(6); base.notes.push('Buying with a loan: the 6th house (borrowing) is counted as support.'); }

    const cx = context(bundle);
    base.house = house;
    base.promise = assessPromise(cx, ev, house, karakas);
    const sig = significators(cx, ev, house, karakas, support, contrary);
    base.significators = { primary: [...sig.primary], secondary: [...sig.secondary].filter(n => !sig.primary.has(n)), against: [...sig.against], why: sig.why };
    if (base.promise.level === 'denied') {
      return finish('denied', { headline: `The birth chart does not promise ${ev.eventPhrase}. The ${ordinal(house)} house is weak from the Lagna, from the Moon and in ${ev.varga}, so no dates are given.` });
    }

    const lo = Math.max(from, birth + app.minAge * YEAR), hiAge = birth + app.maxAge * YEAR;
    const hEnd = Math.min(+base.horizonEnd, hiAge), far = Math.min(from + R().maxLookaheadYears * YEAR, hiAge);
    if (lo >= hEnd) return finish('notNow', { headline: `The client will be below age ${app.minAge} for this whole period.` });
    const near = scan(cx, sig, house, lo, hEnd);
    const strong = w => (w.grade === 'Strong' ? 1 : 0);
    const ranked = near.windows.slice().sort((a, b) => (ev.soonest ? strong(b) - strong(a) : b.score - a.score) || a.startDate - b.startDate);
    base.windows = ranked.map(w => explainWindow(cx, sig, house, w));
    base.earliest = base.windows.reduce((a, b) => (!a || b.startDate < a.startDate ? b : a), null);
    base.coverage = near.windows.reduce((s, w) => s + (w.endDate - w.startDate), 0) / (hEnd - lo);
    const bad = near.adScores.filter(a => a.end - a.start > 90 * DAY).sort((a, b) => a.v - b.v)[0];
    if (bad && bad.v < 1) base.worst = { startDate: new Date(bad.start), endDate: new Date(bad.end), mahadasha: bad.md, antardasha: bad.ad };

    if (!base.windows.length) {
      const later = far > hEnd ? scan(cx, sig, house, hEnd, far).windows[0] : null;
      base.later = later ? explainWindow(cx, sig, house, later) : null;
      const weak = base.promise.level === 'weak';
      return finish(weak ? 'unlikely' : 'notNow', { headline: (weak
        ? `The promise of ${ev.eventPhrase} is weak, and no supporting period falls in the next ${years} years.`
        : `The chart allows ${ev.eventPhrase}, but no supporting period falls in the next ${years} years.`) });
    }
    if (base.promise.level === 'weak') {
      if (ranked[0].grade !== 'Strong') return finish('unlikely', { headline: `The promise of ${ev.eventPhrase} is weak, and the periods available are not strong enough to overcome it.` });
      return finish('unlikely', { headline: `The promise of ${ev.eventPhrase} is weak. The period below is the best opening, but treat it as a chance, not an expectation.` });
    }
    if (base.promise.level === 'delayed') return finish('delayed', { headline: `The chart supports ${ev.eventPhrase}, but with delay or obstacles.` });
    return finish('yes', { headline: `The chart supports ${ev.eventPhrase}.` });
  };

  // Does the answer survive a small birth-time error?
  NS.stability = function (bundle, eventId, facts, opts, minutes) {
    const c = bundle.chart;
    if (typeof c.latitude !== 'number' || typeof c.longitude !== 'number') return null;
    const main = NS.evaluate(bundle, eventId, facts, opts);
    if (main.code === 'na') return null;
    const m = minutes || 5, changes = [];
    [-m, m].forEach(d => {
      const r = NS.evaluate(NS.buildBundle(new Date(+c.birthUtc + d * 6e4), c.latitude, c.longitude), eventId, facts, opts);
      const a = main.windows[0], b = r.windows[0], when = `${m} minutes ${d < 0 ? 'earlier' : 'later'}`;
      if (r.code !== main.code) changes.push(`Born ${when}, the answer becomes "${r.label}".`);
      else if (a && b && (b.startDate > a.endDate || a.startDate > b.endDate)) changes.push(`Born ${when}, the ${main.kind === 'problem' ? 'first supporting period' : 'best window'} moves.`);
    });
    return { minutes: m, stable: !changes.length, changes };
  };

  // A planet's dignity in a divisional chart, -1..+1.
  NS.vargaDignity = (cx, name, key) => { const p = vargaView(cx, key).pos[name]; return dignityScore(name, p.s, p.deg, false)[0]; };

  // Shared building blocks for eventDecisionProblems.js.
  NS.parts = { signIdx, influences, houseFrom, lordOf, clamp, context, planetStrength, houseStrength, transitSigns, DAY, YEAR };
  return NS;
})();
