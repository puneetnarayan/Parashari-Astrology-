/* =========================================================
   EVENT DECISION — problem questions: court case, money troubles,
   monetary loss, illness, operation. Pure calculation.

   Each question scores every period on ONE signed scale (relief minus
   trouble), so a good and a difficult period can never overlap. The
   verdict combines that timeline with the strength of the birth chart.
   ========================================================= */
(function () {
  const NS = window.EventDecision, P = NS.parts, { DAY, YEAR, clamp } = P;
  const ord = NS.ordinal, cfgAll = () => window.EVENT_DECISION_RULES;
  const domain = id => { const d = cfgAll().problems[id]; return d.sameAs ? Object.assign({}, cfgAll().problems[d.sameAs], { label: d.label, question: d.question }) : d; };
  NS.toDate = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], 5)) : null; };

  // --- Role of each planet for this question, -1 (trouble) .. +1 (relief) ---
  function roles(cx, dom, facts) {
    const trouble = facts.role === 'defendant' && dom.defendantTrouble ? dom.defendantTrouble : dom.trouble, out = {};
    const weight = h => (dom.relief[h] || 0) - (trouble[h] || 0);
    const text = h => (weight(h) > 0 ? 'helping' : 'troubling');
    const raw = {};
    cx.all.forEach(p => {
      const h = P.houseFrom(cx.asc, p.s), why = []; let v = 0;
      if (weight(h)) { v += weight(h); why.push(`placed in the ${text(h)} ${ord(h)} house`); }
      for (let i = 1; i <= 12; i++) if (P.lordOf(cx.asc + i - 1) === p.name && weight(i)) { v += 0.8 * weight(i); why.push(`lord of the ${text(i)} ${ord(i)} house`); }
      raw[p.name] = { v, why };
    });
    cx.all.forEach(p => {
      let { v, why } = raw[p.name]; why = why.slice();
      if (p.name === 'Rahu' || p.name === 'Ketu') { const d = P.lordOf(p.s); v += 0.6 * raw[d].v; why.push(`acts for ${d}`); }
      if (dom.karakas.includes(p.name)) { v += 0.2; why.push('natural significator'); }
      v = clamp(v / 1.6, -1, 1) * 0.8;
      // A strong helper delivers more, a weak one less. Strength never turns a trouble-maker into a helper.
      if (v > 0) v = Math.max(0, v + 0.3 * P.planetStrength(cx, p.name, cx.asc).v);
      out[p.name] = { v, why: why.join('; ') };
    });
    return out;
  }

  // --- Signed score for every step between two dates ---
  function series(cx, dom, role, from, to) {
    const step = cfgAll().scanStepDays * DAY, out = [];
    const anchorSigns = dom.anchors.map(h => (cx.asc + h - 1) % 12), anchorLords = anchorSigns.map(s => cx.byName[P.lordOf(s)].s);
    const bav = cx.bundle.ashtakvarga && cx.bundle.ashtakvarga.bav;
    const transit = t => {
      const [j, s] = P.transitSigns(t), notes = []; let v = 0;
      if (anchorSigns.concat(anchorLords).some(x => P.influences('Jupiter', j, x))) { v += 0.2; notes.push(`Jupiter in ${SIGNS[j]} supports the relevant houses`); }
      if (bav) v += bav.Jupiter[j] >= 5 ? 0.08 : bav.Jupiter[j] <= 3 ? -0.08 : 0;
      const m = P.houseFrom(cx.moonSign, s);
      if ([12, 1, 2].includes(m)) { v -= 0.15; notes.push('Sade Sati is running'); } else if (m === 8) { v -= 0.12; notes.push('Saturn is 8th from the Moon'); }
      if (role.Saturn.v <= 0 && anchorSigns.some(x => P.influences('Saturn', s, x))) { v -= 0.12; notes.push(`Saturn in ${SIGNS[s]} presses on the relevant houses`); }
      return { v, notes };
    };
    cx.bundle.dasha.forEach(md => {
      if (+md.endDate <= from || +md.startDate >= to) return;
      md.antardashas.forEach(ad => {
        if (+ad.endDate <= from || +ad.startDate >= to) return;
        buildSubPeriods(ad.lord, ad.years, ad.startDate).forEach(pd => {
          const p0 = Math.max(+pd.startDate, from, +md.startDate), p1 = Math.min(+pd.endDate, to, +md.endDate);
          const d = (1.5 * role[md.lord].v + 2 * role[ad.lord].v + role[pd.lord].v) / 4.5;
          for (let t = p0; t < p1; t += step) {
            const e = Math.min(t + step, p1), tr = transit((t + e) / 2);
            out.push({ t, e, v: d + tr.v, md: md.lord, ad: ad.lord, pd: pd.lord, adEnd: +ad.endDate, notes: tr.notes });
          }
        });
      });
    });
    return out;
  }

  function periods(segs, test, minDays, role, better) {
    const wins = []; let cur = null;
    segs.forEach(x => {
      if (!test(x.v)) return;
      if (cur && x.t - cur.end <= cfgAll().joinGapDays * DAY && !segs.some(y => y.t >= cur.end && y.t < x.t && better * y.v < 0)) { cur.end = x.e; cur.segs.push(x); }
      else { cur = { start: x.t, end: x.e, segs: [x] }; wins.push(cur); }
    });
    return wins.filter(w => w.end - w.start >= minDays * DAY).map(w => {
      const dur = w.segs.reduce((s, x) => s + x.e - x.t, 0), avg = w.segs.reduce((s, x) => s + x.v * (x.e - x.t), 0) / dur;
      const peak = w.segs.reduce((a, b) => (better * b.v > better * a.v ? b : a));
      const why = [[peak.md, 'mahadasha'], [peak.ad, 'antardasha'], [peak.pd, 'pratyantardasha']].filter(([n]) => better * role[n].v > 0 && role[n].why)
        .map(([n, l]) => `${n} ${l}: ${role[n].why}.`).concat(peak.notes.filter(n => (/^Jupiter/.test(n) ? better > 0 : better < 0)).map(n => n + '.'));
      return { startDate: new Date(w.start), endDate: new Date(w.end), score: avg, mahadasha: peak.md, antardasha: peak.ad, pratyantars: [peak.pd], why: why.length ? why : ['The combined score, not one planet, makes this period stand out.'], against: [] };
    });
  }

  // --- Strength of the birth chart for this question ---
  function natal(cx, id, dom) {
    const good = [], bad = [], parts = [];
    const take = (x, prefix, flip) => { (flip ? bad : good).push(...x.good.map(t => prefix + t)); (flip ? good : bad).push(...x.bad.map(t => prefix + t)); return x.v; };
    const both = (h, prefix, flip) => { // house lord, seen from Lagna and Moon
      const l = P.lordOf(cx.asc + h - 1), m = P.lordOf(cx.moonSign + h - 1);
      return 0.65 * take(P.planetStrength(cx, l, cx.asc), prefix, flip) + 0.35 * P.planetStrength(cx, m, cx.moonSign).v;
    };
    const house = (h, prefix, flip) => 0.65 * take(P.houseStrength(cx, (cx.asc + h - 1) % 12, `${ord(h)} house`), prefix, flip) + 0.35 * P.houseStrength(cx, (cx.moonSign + h - 1) % 12, '', 'Moon').v;
    const part = (name, v, against) => { parts.push({ name, v, against: !!against }); return v; };
    let v;
    if (id === 'court') {
      const in6 = cx.all.filter(p => P.houseFrom(cx.asc, p.s) === 6), mal = in6.filter(p => !cx.benefic(p.name)).map(p => p.name);
      const fight = clamp(0.6 * both(6, '') + 0.3 * mal.length, -1, 1);
      if (mal.length) good.push(`${mal.join(', ')} in the 6th house: power to defeat opponents`);
      const self = part('Your side', 0.4 * both(1, '') + 0.35 * fight + 0.25 * both(11, ''));
      const opp = part('The opponent', 0.6 * both(7, 'Opponent: ', true) + 0.4 * house(7, 'Opponent: ', true), true);
      v = self - opp;
    } else if (id === 'money' || id === 'loss') {
      v = 0.7 * part('Savings (2nd house)', 0.65 * both(2, '') + 0.35 * house(2, '')) * 0.65 + 0.7 * part('Income (11th house)', 0.65 * both(11, '') + 0.35 * house(11, '')) * 0.65
        + 0.1 * part('Jupiter', take(P.planetStrength(cx, 'Jupiter', cx.asc), ''));
    } else if (id === 'separation') {
      const D9 = n => NS.vargaDignity(cx, n, 'D9'), bond = part('The marriage bond (7th house)', 0.6 * both(7, '') + 0.4 * house(7, ''));
      const fam = part('Family life (2nd house)', 0.6 * both(2, '') + 0.4 * house(2, '')), ven = part('Venus', take(P.planetStrength(cx, 'Venus', cx.asc), ''));
      const l7 = P.lordOf(cx.asc + 6), d9 = part('D9 chart (Venus and the 7th lord)', (D9('Venus') + D9(l7)) / 2);
      if (d9 >= 0.3) good.push('Venus and the 7th lord are strong in D9'); if (d9 <= -0.3) bad.push('Venus and the 7th lord are weak in D9');
      v = 0.45 * bond + 0.15 * fam + 0.2 * ven + 0.2 * d9;
    } else {
      const body = part('Body and vitality (1st house)', 0.7 * both(1, '') + 0.3 * house(1, ''));
      const lum = part('Sun and Moon', (take(P.planetStrength(cx, 'Sun', cx.asc), '') + take(P.planetStrength(cx, 'Moon', cx.asc), '')) / 2);
      const l6 = P.lordOf(cx.asc + 5), same = l6 === P.lordOf(cx.asc);
      const ill = same ? 0 : part('Strength of the illness (6th lord)', take(P.planetStrength(cx, l6, cx.asc), 'Illness: ', true), true);
      v = 0.65 * body + 0.2 * lum - 0.15 * ill;
    }
    const uniq = a => Array.from(new Set(a));
    return { score: v, level: v <= dom.natal.low ? 'low' : v <= dom.natal.mid ? 'mid' : 'high', parts, good: uniq(good), bad: uniq(bad) };
  }

  // Exposed for calibration.
  NS.problemRaw = function (bundle, id, facts, from, to) {
    const cx = P.context(bundle), dom = domain(id), role = roles(cx, dom, facts || {});
    return { natal: natal(cx, id, dom).score, series: series(cx, dom, role, from, to) };
  };

  // --- Operation: quality of one day ---
  function dayFactors(cx, date, bodySign) {
    const lon = n => computeSingleLongitude(n, date), moon = lon('Moon'), sun = lon('Sun'), mars = lon('Mars');
    const good = [], bad = []; let v = 0;
    const add = (x, t) => { v += x; (x > 0 ? good : bad).push(t); };
    const ms = P.signIdx(moon), fromMoon = P.houseFrom(cx.moonSign, ms);
    if (bodySign !== null && ms === bodySign) add(-1, `Moon in ${SIGNS[ms]}, the sign of the body part being operated on`);
    if (fromMoon === 8) add(-1, 'Moon 8th from the birth Moon (Chandrashtama)');
    else if (fromMoon === 4 || fromMoon === 12) add(-0.4, `Moon ${ord(fromMoon)} from the birth Moon`);
    else if ([3, 6, 10, 11].includes(fromMoon)) add(0.4, `Moon ${ord(fromMoon)} from the birth Moon`);
    if (P.houseFrom(cx.asc, ms) === 8) add(-0.4, 'Moon in the 8th house from the Lagna');
    const elong = normalizeDegrees(moon - sun);
    if (elong < 12 || elong > 348) add(-0.75, 'New Moon'); else if (Math.abs(elong - 180) < 12) add(-0.75, 'Full Moon');
    else if (elong > 180) add(0.25, 'Waning Moon');
    const nak = nakshatraFromLongitude(moon).name;
    if (['Ardra', 'Ashlesha', 'Jyeshtha', 'Mula'].includes(nak)) add(0.25, `${nak} nakshatra, traditionally suited to surgery`);
    const mh = P.houseFrom(cx.asc, P.signIdx(mars));
    if (mh === 8 || mh === 1) add(-0.5, `Mars transiting the ${ord(mh)} house: risk of bleeding or inflammation`);
    const wd = date.getUTCDay(); if (wd === 2 || wd === 6) add(0.2, `${wd === 2 ? 'Tuesday' : 'Saturday'}, traditionally suited to surgery`);
    return { v, good, bad };
  }

  function evaluateOperation(cx, dom, role, nat, facts, base, from, finish) {
    const bodySign = facts.bodyPart ? Number(facts.bodyPart) : null;
    // Reading for a date = birth chart (vitality) + running period + the day itself.
    const read = d => {
      const seg = series(cx, dom, role, +d, +d + DAY)[0], day = dayFactors(cx, d, bodySign);
      const period = seg.v >= dom.hi ? 1 : seg.v <= dom.lo ? -1 : 0, n = nat.level === 'high' ? 0.5 : nat.level === 'low' ? -0.75 : 0;
      const v = n + period + day.v, good = day.good.slice(), bad = day.bad.slice();
      if (period > 0) good.unshift(`${seg.md} / ${seg.ad} / ${seg.pd}: a recovery period`);
      if (period < 0) bad.unshift(`${seg.md} / ${seg.ad} / ${seg.pd}: a difficult health period`);
      return { date: d, v, good, bad, grade: v >= 0.4 ? 'Favourable' : v <= -0.6 ? 'Unfavourable' : 'Mixed' };
    };
    const urgent = facts.urgency === 'urgent', today = new Date(Math.floor(from / DAY) * DAY + 5 * 36e5); // 10:30 am India time
    const entered = ['opDate1', 'opDate2', 'opDate3'].map(k => NS.toDate(facts[k])).filter(Boolean);
    const given = entered.filter(d => +d >= +today && +d <= from + 2 * YEAR);
    if (given.length < entered.length) base.notes.push('Dates in the past or more than 2 years ahead were ignored.');
    base.dates = given.map(read);
    if (!given.length && urgent) { base.dates = [read(today)]; base.notes.push('No date given: today was read.'); }
    if (!urgent) { // best days in the next 60, one per week at most
      const days = []; for (let i = 3; i <= 60; i++) days.push(read(new Date(+today + i * DAY)));
      days.filter(d => d.grade === 'Favourable').sort((a, b) => b.v - a.v || a.date - b.date).forEach(d => {
        if (base.betterDays.length < 4 && base.betterDays.every(x => Math.abs(x.date - d.date) >= 5 * DAY)) base.betterDays.push(d);
      });
      base.betterDays.sort((a, b) => a.date - b.date); base.dayShare = days.filter(d => d.grade === 'Favourable').length / days.length;
      if (!base.betterDays.length) base.nextGood = periods(series(cx, dom, role, from + 60 * DAY, from + 3 * YEAR), v => v >= dom.hi, 30, role, 1)[0] || null;
    }
    base.notes.push('Days are read from the Moon at 10:30 am India time; the Moon can change sign later in the day.');
    if (!base.dates.length) {
      return finish('needsDate', { headline: 'Enter the planned date to get a reading for the operation itself.' });
    }
    const best = base.dates.reduce((a, b) => (b.v > a.v ? b : a)), many = base.dates.length > 1 ? `The best of the dates given, ${best.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })},` : 'This date';
    base.bestDate = best;
    return finish(best.grade === 'Favourable' ? 'opGood' : best.grade === 'Mixed' ? 'opMixed' : 'opBad', { headline: {
      Favourable: `${many} is favourable: a good outcome is indicated.`,
      Mixed: `${many} is mixed: success is possible, but expect a harder or slower recovery.`,
      Unfavourable: `${many} is unfavourable: complications or a poor result are indicated.`
    }[best.grade] });
  }

  const VERDICT = {
    win: ['Win indicated', 'good'], even: ['Could go either way', 'neutral'], lose: ['Loss indicated', 'bad'],
    na: ['Does not apply', 'neutral'], sepHigh: ['Separation risk indicated', 'bad'], sepSome: ['Strain, but it can hold', 'neutral'], sepLow: ['No major break indicated', 'good'],
    relief: ['Yes, it will end', 'good'], partial: ['Temporary relief only', 'neutral'], noRelief: ['No relief in this period', 'bad'],
    lossHigh: ['Loss is indicated', 'bad'], lossSome: ['Some risk', 'neutral'], lossLow: ['No major loss indicated', 'good'],
    recover: ['Recovery indicated', 'good'], slow: ['Slow or incomplete recovery', 'neutral'], noRecover: ['No clear recovery in this period', 'bad'],
    opGood: ['Good outcome indicated', 'good'], opMixed: ['Mixed', 'neutral'], opBad: ['Unfavourable', 'bad'], needsDate: ['Date needed', 'neutral']
  };

  NS.evaluateProblem = function (bundle, id, facts, opts) {
    const dom = domain(id), birth = +bundle.chart.birthUtc, from = +(opts.from || new Date()), years = opts.years || 10, to = from + years * YEAR;
    const base = { eventId: id, kind: 'problem', event: dom, facts, years, from: new Date(from), horizonEnd: new Date(to), windows: [], difficult: [], notes: [], advice: [], betterDays: [] };
    const finish = (code, extra) => Object.assign(base, { code, label: VERDICT[code][0], tone: VERDICT[code][1] }, extra);
    if (id === 'separation' && ['single', 'divorced', 'widowed'].includes(facts.maritalStatus)) return finish('na', { headline: 'The client is not married at present, so this question does not apply.' });
    const cx = P.context(bundle), role = roles(cx, dom, facts), nat = natal(cx, id, dom);
    base.natal = nat; base.roles = role;
    if (id === 'operation') return evaluateOperation(cx, dom, role, nat, facts, base, from, finish);

    const segs = series(cx, dom, role, from, to), minGood = facts.duration === 'chronic' ? 90 : 30;
    base.difficult = periods(segs, v => v <= dom.lo, 30, role, -1);
    let good = periods(segs, v => v >= dom.hi, minGood, role, 1);
    base.now = segs[0].v <= dom.lo ? 'difficult' : segs[0].v >= dom.hi ? 'good' : 'neutral';

    // When did it begin? The period that brought the problem must end before relief counts.
    const start = NS.toDate(facts['start_' + id]);
    if (start && +start > birth && +start <= from) {
      const s = series(cx, dom, role, +start, +start + DAY)[0];
      const cause = [s.ad, s.md, s.pd].filter((n, i, a) => role[n].v < 0 && a.indexOf(n) === i);
      base.began = { date: start, md: s.md, ad: s.ad, pd: s.pd, cause, agrees: s.v < 0 };
      if (role[s.ad].v < 0 && s.adEnd > from) {
        base.began.blockedUntil = new Date(s.adEnd);
        good = good.map(w => (+w.startDate < s.adEnd && +w.endDate > s.adEnd ? Object.assign({}, w, { startDate: new Date(s.adEnd) }) : w)).filter(w => +w.startDate >= s.adEnd && w.endDate - w.startDate >= minGood * DAY);
      }
    } else if (facts['start_' + id]) base.notes.push('The start date was ignored because it is before birth or in the future.');
    good.forEach(w => { w.grade = w.score >= dom.hi + 0.12 ? 'Strong' : 'Moderate'; });
    base.difficult.forEach(w => { w.grade = w.score <= dom.lo - 0.12 ? 'Severe' : 'Moderate'; });
    // Nothing in this horizon: say when support first comes, so a shorter horizon never hides it.
    if (!good.length) { const l = periods(series(cx, dom, role, Math.max(to, base.began && base.began.blockedUntil ? +base.began.blockedUntil : 0), from + cfgAll().maxLookaheadYears * YEAR), v => v >= dom.hi, minGood, role, 1)[0]; base.later = l || null; }
    base.windows = good; // in date order: for a problem, the first relief matters most
    base.coverage = good.reduce((s, w) => s + (w.endDate - w.startDate), 0) / (to - from);
    const first = good[0], bad = base.difficult[0], tip = t => base.advice.push(t);
    const chance = first ? '' : ` No supporting period falls in the next ${years} years.`;

    if (id === 'court') {
      let v = nat.score; const d = NS.toDate(facts.decisionDate);
      if (d && +d >= from && +d < to) {
        const s = segs.find(x => +d >= x.t && +d < x.e) || segs[segs.length - 1];
        v += s.v >= dom.hi ? 0.2 : s.v <= dom.lo ? -0.2 : 0;
        base.onDate = { date: d, state: s.v >= dom.hi ? 'good' : s.v <= dom.lo ? 'difficult' : 'neutral' };
      }
      const rel = relationBetween(P.lordOf(cx.asc), P.lordOf(cx.asc + 6));
      const code = v <= dom.natal.low ? 'lose' : v <= dom.natal.mid ? 'even' : 'win';
      if (rel === 'Friend' && code !== 'win') tip('A settlement is workable: your ruling planet and the opponent\'s are friendly.');
      if (rel === 'Enemy' && code !== 'win') tip('The opponent is unlikely to compromise easily.');
      if (first) tip(code === 'lose' ? 'If you negotiate, do it in the first supporting period below.' : 'Press for hearings and a decision in the supporting periods below.');
      if (bad) tip('Expect setbacks in the difficult periods below.');
      return finish(code, { headline: { win: 'Your side is stronger than the opponent\'s in this chart.', even: 'Neither side is clearly stronger. Timing will decide it.', lose: 'The opponent is stronger than your side in this chart.' }[code] + chance });
    }
    if (id === 'loss') {
      const ahead = base.difficult.filter(w => +w.startDate < from + Math.min(years, 5) * YEAR);
      const severe = ahead.some(w => w.grade === 'Severe');
      const code = !ahead.length ? 'lossLow' : (severe && nat.level !== 'high') || nat.level === 'low' ? 'lossHigh' : 'lossSome';
      if (ahead.length) tip('Avoid lending, guarantees, speculation and large commitments in the difficult periods below.');
      return finish(code, { headline: { lossLow: 'No strongly loss-making period falls in the next 5 years.', lossSome: 'There is a loss-making period ahead, but the birth chart can absorb it.', lossHigh: 'A loss-making period is ahead and the birth chart gives little protection against it.' }[code] });
    }
    if (id === 'separation') {
      const ahead = base.difficult.filter(w => +w.startDate < from + Math.min(years, 5) * YEAR), severe = ahead.some(w => w.grade === 'Severe');
      const code = !ahead.length ? (nat.level === 'low' ? 'sepSome' : 'sepLow') : nat.level === 'low' || (severe && nat.level === 'mid') ? 'sepHigh' : severe || nat.level === 'mid' ? 'sepSome' : 'sepLow';
      if (code !== 'sepLow' && bad) tip('Avoid final decisions and legal steps taken in anger during the difficult periods below.');
      if (first) tip('Use the supporting periods below for counselling, family mediation or a settled agreement.');
      return finish(code, { headline: { sepLow: 'The marriage is not strongly threatened in the next 5 years.', sepSome: ahead.length ? 'The marriage comes under strain, but separation is not the likely result.' : 'The bond is weak in the birth chart, but no strongly difficult period falls in the next 5 years.', sepHigh: 'The bond is weak in the birth chart and a period of serious conflict is ahead: separation is a real possibility.' }[code] });
    }
    if (id === 'money') {
      const code = !first ? 'noRelief' : nat.level === 'low' ? 'partial' : 'relief';
      return finish(code, { headline: { relief: 'The chart shows money troubles easing.', partial: 'Money improves for a time, but the birth chart is weak for lasting wealth, so trouble can return.', noRelief: 'The chart does not show money troubles ending.' }[code] + chance });
    }
    const code = !first ? 'noRecover' : nat.level === 'low' ? 'slow' : 'recover';
    if (bad) tip('Take extra care, with closer medical follow-up, in the difficult periods below.');
    return finish(code, { headline: { recover: 'The chart shows recovery.', slow: 'Vitality is weak in this chart: improvement comes, but relapse or lasting effects are indicated.', noRecover: 'The chart does not show a clear recovery.' }[code] + chance });
  };
})();
