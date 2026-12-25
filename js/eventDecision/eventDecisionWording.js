/* =========================================================
   EVENT DECISION — wording. One verdict, two disclosure levels:
     'full'   everything the chart shows, for the astrologer
     'client' gentler words for the client, same meaning
   This file never changes a verdict or a date. Neither level states death,
   the sex of an unborn child, or advice to refuse or delay treatment.
   tests/wording.test.js checks that the client version keeps the meaning.
   ========================================================= */
(function () {
  const NS = window.EventDecision;
  const fmt = d => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const span = w => `${fmt(w.startDate)} to ${fmt(w.endDate)}`;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const line = (text, strong) => ({ text, strong: !!strong });
  NS.fmtDate = fmt;

  const SAFE = 'If there is violence or fear at home, get help now; do not wait for a better period.', SPAN = 'This says nothing about anyone\'s health or life span.';
  const FULL_NOTE = { separation: `This is not legal advice. ${SAFE}`, inheritance: SPAN, business: 'This is not financial advice.', court: 'This is not legal advice.', loss: 'This is not financial advice.', child: 'This is not a fertility assessment; keep following medical advice.',
    illness: 'Do not delay or stop treatment because of this reading.', operation: 'Never delay an operation your doctor calls urgent because of this reading.' };
  const CLIENT_NOTE = { separation: `Please talk to a counsellor or lawyer before any decision. ${SAFE}`, inheritance: SPAN, business: 'Please take financial advice before investing.', court: 'Please decide with your lawyer.', loss: 'Please take financial advice before large decisions.', child: 'This is not a medical assessment. Please keep following medical advice.',
    illness: 'Please keep following your doctor\'s treatment.', operation: 'Your doctor\'s advice comes first. Please do not delay an operation the doctor calls urgent.' };

  // What to do about a life event. Problem questions bring their own advice.
  const PLAN = { marriage: 'Put the main effort into meeting and settling a match in', property: 'Plan the purchase for', child: 'The best time to plan for a child is',
    job: 'Put the main effort into applications and interviews in', promotion: 'Ask for the promotion, or take on visible work, in', business: 'Plan the launch for', sale: 'List the property and close the sale in',
    vehicle: 'Plan the purchase for', inheritance: 'Take up papers and family talks in', love: 'Be open to meeting people in', abroad: 'Plan applications so that travel falls in', education: 'Aim for admission in' };
  function eventAdvice(r, all) {
    if (r.kind === 'problem' || r.code === 'na') return [];
    if (!['yes', 'delayed'].includes(r.code) || !r.windows[0]) return all ? ['Make other plans without depending on this.'] : [];
    const out = [`${PLAN[r.eventId]} ${span(r.windows[0])}.`];
    if (all && r.worst && !['child', 'inheritance', 'love'].includes(r.eventId)) out.push(`Avoid fixing it between ${span(r.worst).replace(' to ', ' and ')}.`);
    return out;
  }

  // --- Full truth ---
  function full(r, st) {
    const lines = [], first = r.windows[0], op = r.eventId === 'operation';
    if (r.kind === 'problem') {
      const bad = r.difficult[0], b = r.began;
      if (r.now === 'difficult') lines.push(line('A difficult period is running now.')); else if (r.now === 'good') lines.push(line('A supporting period is running now.'));
      if (!op && first) lines.push(line(`${{ court: 'First supporting period', loss: 'First gaining period', money: 'Relief first comes', illness: 'Improvement first comes', separation: 'First easier period' }[r.eventId]}: ${span(first)}`, true));
      if (!op && bad) lines.push(line(r.now === 'difficult' ? `The current difficult period ends: ${fmt(bad.endDate)}.` : `Next difficult period: ${span(bad)}.`));
      if (b) lines.push(line(b.agrees ? `It began in ${b.md} / ${b.ad}, which this chart marks as troubling${b.cause.length ? ` (${b.cause.join(', ')})` : ''}.${b.blockedUntil ? ` That antardasha runs until ${fmt(b.blockedUntil)}, so earlier relief is not counted.` : ''}`
        : `It began in ${b.md} / ${b.ad}, which this chart does not mark as troubling. Check the start date and birth time; treat this reading with more caution.`));
      if (r.onDate) lines.push(line(`The expected decision date falls in a ${{ good: 'supporting', difficult: 'difficult', neutral: 'neutral' }[r.onDate.state]} period.`));
    } else {
      if (first) lines.push(line(`${r.code === 'unlikely' ? 'Best opening' : 'Best period'}: ${span(first)}`, true));
      if (first && r.earliest !== first) lines.push(line(`Earliest possible: ${span(r.earliest)} (${r.earliest.grade.toLowerCase()}).`));
      if (r.worst) lines.push(line(`Least favourable: ${span(r.worst)} (${r.worst.mahadasha} / ${r.worst.antardasha}).`));
    }
    if (r.later) lines.push(line(`Looking further ahead, the first supporting period is ${span(r.later)}.`));
    if (st) lines.push(Object.assign(st.stable ? line(`Birth time: the answer holds if the time is off by ${st.minutes} minutes.`) : line(`Birth time matters here. ${st.changes.join(' ')}`, true), { birthTime: true }));
    const good = r.windows.map(w => ({ startDate: w.startDate, endDate: w.endDate, label: w.grade, tone: w.grade === 'Strong' ? 'good' : 'neutral' }));
    const bad = (r.difficult || []).map(w => ({ startDate: w.startDate, endDate: w.endDate, label: `Difficult (${w.grade.toLowerCase()})`, tone: 'bad' }));
    return { label: r.label, headline: r.headline, lines, periods: good.concat(bad), advice: (r.advice || []).concat(eventAdvice(r, true)), note: FULL_NOTE[r.eventId] || '' };
  }

  // --- Mellowed ---
  // [label, sentence]. Each keeps the direction of the verdict it softens.
  function clientText(r) {
    const what = r.event.eventPhrase, yrs = `the next ${r.years} years`, plan = 'It is wise to plan ahead without depending on it.', has = r.windows.length > 0;
    const none = `No clearly supportive period shows in ${yrs}.`, below = has ? 'The supportive periods are below.' : none;
    return {
      na: ['Does not apply', 'This question does not apply at present.'],
      denied: ['Not showing in this chart', `This chart does not show ${what}. ${plan}`],
      unlikely: ['Limited support', `The support for ${what} is limited. ${has ? 'Treat the period below as a chance, not a certainty.' : none} ${plan}`],
      notNow: ['Not in these years', `${cap(what || '')} is not showing in ${yrs}. ${plan}`],
      delayed: ['Yes, with patience', `${cap(what || '')} is supported, but it is likely to take longer than hoped.`],
      yes: ['Yes', `This chart supports ${what}.`],
      win: ['Favourable to you', `Your side has the advantage in this matter. ${below}`],
      even: ['Open', `The outcome is open and timing matters. ${below}`],
      lose: ['The other side has the advantage', `The other side looks stronger in this matter. A settlement looks better than a long fight. ${below}`],
      relief: ['Pressure eases', `Money pressure is shown easing. ${below}`],
      partial: ['Relief for a time', `Money improves for a time, but pressure can return, so save during the good periods. ${below}`],
      noRelief: ['Pressure continues for now', `Money pressure is likely to continue through ${yrs}. Careful spending matters more than waiting for a change.`],
      lossHigh: ['Money needs protection', 'A period with a real risk of losing money is ahead. Please keep savings safe and avoid new risks.'],
      lossSome: ['Some care needed', 'There is a period when money needs more care, though the chart can absorb some strain.'],
      lossLow: ['No major loss showing', 'No strongly risky period for money shows in the next 5 years.'],
      sepHigh: ['The marriage needs care', 'A period of real strain on the marriage is ahead, and the bond may be seriously tested. Early help and calm decisions matter.'],
      sepSome: ['Some strain possible', 'The marriage may go through some strain, though a break is not the likely result.'],
      sepLow: ['No major threat showing', 'No major threat to the marriage shows in the next 5 years.'],
      recover: ['Recovery is shown', `The chart supports recovery. ${below}`],
      slow: ['Slow improvement', `Improvement is shown, but it is likely to be slow, and some effects may remain or return. ${below}`],
      noRecover: ['Recovery not clearly showing yet', `Clear recovery does not show in ${yrs}. Steady care and close contact with your doctor matter most.`],
      opGood: ['Supportive date', `${many(r)} is supportive.`],
      opMixed: ['Partly supportive date', `${many(r)} is only partly supportive. Allow extra time for recovery.`],
      opBad: ['Not a supportive date', `${many(r)} is not a supportive one. ${r.facts.urgency === 'urgent' ? 'Please go ahead as your doctor advises, and arrange extra care afterwards.' : 'If your surgeon says there is a choice of dates, ask about another day. Otherwise arrange extra care afterwards.'}`],
      needsDate: ['Date needed', 'A planned date is needed for this reading.']
    }[r.code];
  }
  const many = r => (r.dates && r.dates.length > 1 ? `The best of your dates, ${fmt(r.bestDate.date)},` : 'This date');

  function client(r, st) {
    const [label, headline] = clientText(r), lines = [], advice = [], left = [], first = r.windows[0], op = r.eventId === 'operation';
    if (r.kind === 'problem') {
      if (!op && r.now === 'difficult') lines.push(line(`This is a demanding time${r.difficult[0] ? `, until about ${fmt(r.difficult[0].endDate)}` : ''}.`));
      if (!op && first && r.eventId !== 'loss') lines.push(line(`${{ court: 'First supportive period', money: 'Relief first shows', illness: 'Improvement first shows', separation: 'First easier period' }[r.eventId]}: ${span(first)}`, true));
      if (r.began && r.began.blockedUntil) lines.push(line(`Relief is not expected before ${fmt(r.began.blockedUntil)}.`));
      if (r.onDate && r.onDate.state !== 'neutral') lines.push(line(`The expected decision date is ${r.onDate.state === 'good' ? '' : 'not '}in a supportive period.`));
      if (r.code === 'lose' && first) advice.push(`The best time to talk about a settlement is ${span(first)}.`);
      if (r.eventId === 'court' && r.code !== 'lose' && first) advice.push('Press for a decision in the supportive periods.');
      if (r.eventId === 'loss' && r.code !== 'lossLow') advice.push('Avoid lending, guarantees and speculation in the periods that need care.');
      if (r.eventId === 'separation' && first) advice.push('Use the supportive periods for counselling or family mediation.');
      if (r.eventId === 'separation' && r.code !== 'sepLow' && r.difficult.length) advice.push('Avoid final decisions made in anger in the periods that need care.');
      if (r.eventId === 'illness' && r.difficult.length) advice.push('Keep closer medical follow-up in the periods that need care.');
    } else advice.push(...eventAdvice(r, false));
    if (r.kind !== 'problem' && first && r.code !== 'unlikely') lines.push(line(`Most supportive period: ${span(first)}`, true));
    if (r.later) lines.push(line(`Looking further ahead, the first supportive period is ${span(r.later)}.`));
    if (st && !st.stable) lines.push(line('A few minutes\' difference in birth time could change this answer. Please confirm the exact time.'));
    if (op && (r.betterDays || []).length) advice.push(`More supportive days, if the doctor agrees: ${r.betterDays.map(d => fmt(d.date)).join(', ')}.`);

    const good = r.windows.slice(0, 4), bad = (r.difficult || []).slice(0, 3);
    const periods = good.map(w => ({ startDate: w.startDate, endDate: w.endDate, label: w.grade === 'Strong' ? 'Very supportive' : 'Supportive', tone: w.grade === 'Strong' ? 'good' : 'neutral' }))
      .concat(bad.map(w => ({ startDate: w.startDate, endDate: w.endDate, label: w.grade === 'Severe' ? 'Take extra care' : 'Take care', tone: 'bad' }))).sort((a, b) => a.startDate - b.startDate);

    // What the astrologer should know was not said.
    const evidence = (r.promise || r.natal || { bad: [] }).bad;
    if (r.worst) left.push(`Least favourable period: ${span(r.worst)}.`);
    if (r.now === 'difficult' && op) left.push('A difficult period is running now.');
    if (r.began) left.push(r.began.agrees ? `The problem began in ${r.began.md} / ${r.began.ad}, a troubling period.` : `The start date does not fit this chart (${r.began.md} / ${r.began.ad} is not marked as troubling).`);
    if (st && !st.stable) st.changes.forEach(c => left.push(c));
    (r.difficult || []).filter(w => w.grade === 'Severe').forEach(w => left.push(`${span(w)} is graded severe.`));
    if (r.windows.length > good.length) left.push(`${r.windows.length - good.length} more supporting period(s).`);
    if ((r.difficult || []).length > bad.length) left.push(`${r.difficult.length - bad.length} more difficult period(s).`);
    (r.dates || []).forEach(d => d.bad.forEach(t => left.push(`${fmt(d.date)}: ${t}.`)));
    r.windows.forEach(w => (w.against || []).forEach(t => left.push(`${span(w)}: ${t}`)));
    evidence.forEach(t => left.push(`Evidence against: ${t}.`));
    (r.notes || []).forEach(t => left.push(`Assumption: ${t}`));
    return { label, headline, lines, periods, advice, note: CLIENT_NOTE[r.eventId] || '',
      softened: [{ full: r.label, client: label }, { full: r.headline, client: headline }].filter(x => x.full !== x.client), leftOut: Array.from(new Set(left)) };
  }

  NS.wording = (result, level, stability) => Object.assign({ level: level === 'full' ? 'full' : 'client', tone: result.tone }, level === 'full' ? full(result, stability) : client(result, stability));
})();
