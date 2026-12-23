/* "Ask a Question" tab — client facts form and verdict screen.
   All decisions are made in eventDecisionEngine.js; this file only displays. */
window.EventDecisionUI = (function () {
  const UI = {};
  let chartRef = null, eventId = 'marriage', years = 10, facts = {}, asked = new Set();
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmt = d => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const list = items => `<ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  const select = (key, label, value, options) => `<label>${esc(label)}<select data-ed="${key}">${options.map(([v, t]) =>
    `<option value="${esc(v)}"${String(value || '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const LEVEL = { promised: ['Promised', 'good'], delayed: ['Promised, with delay', 'neutral'], weak: ['Weak', 'bad'], denied: ['Not promised', 'bad'] };
  const word = v => (v >= 0.25 ? ['Strong', 'good'] : v >= 0 ? ['Fair', 'neutral'] : v >= -0.25 ? ['Weak', 'bad'] : ['Very weak', 'bad']);

  function form() {
    const events = Object.assign({}, window.EVENT_DECISION_RULES.events, window.EVENT_DECISION_RULES.problems), f = [];
    const date = (key, label) => f.push(`<label>${label}<input type="date" data-ed="${key}" value="${esc(facts[key] || '')}"></label>`);
    f.push(select('event', 'Question', eventId, Object.keys(events).map(k => [k, events[k].question])));
    if (eventId !== 'operation') f.push(select('years', 'Look ahead', years, [[5, '5 years'], [10, '10 years'], [15, '15 years'], [20, '20 years']]));
    if (window.EVENT_DECISION_RULES.events[eventId]) f.push(select('sex', 'Sex', facts.sex, [['', 'Not given'], ['Female', 'Female'], ['Male', 'Male']]));
    if (eventId === 'marriage') f.push(select('maritalStatus', 'Marital status', facts.maritalStatus, [['', 'Not given'], ['single', 'Never married'], ['married', 'Married'], ['divorced', 'Divorced'], ['widowed', 'Widowed']]));
    if (eventId === 'child') f.push(select('children', 'Children already born', facts.children, [['', 'None'], ['1', '1'], ['2', '2'], ['3', '3 or more']]));
    if (eventId === 'property') f.push(select('funding', 'Payment', facts.funding, [['', 'Not given'], ['own', 'Own funds'], ['loan', 'With a loan']]));
    if (eventId === 'court') { f.push(select('role', 'Client is the', facts.role, [['', 'Not given'], ['plaintiff', 'Person who filed'], ['defendant', 'Defendant / accused']])); date('start_court', 'Case began'); date('decisionDate', 'Decision expected'); }
    if (eventId === 'money') date('start_money', 'Trouble began');
    if (eventId === 'illness') { date('start_illness', 'Illness began'); f.push(select('duration', 'Type', facts.duration, [['', 'Recent'], ['chronic', 'Long-term']])); }
    if (eventId === 'operation') {
      f.push(select('urgency', 'Urgency', facts.urgency, [['', 'Date can be chosen'], ['urgent', 'Urgent']])); date('opDate1', 'Planned date'); date('opDate2', 'Other date'); date('opDate3', 'Other date');
      f.push(select('bodyPart', 'Body part', facts.bodyPart, window.EVENT_DECISION_RULES.bodyParts));
    }
    return `<div class="ed-form">${f.join('')}</div>`;
  }

  function windowsTable(r) {
    if (!r.windows.length) return '';
    const rows = r.windows.slice(0, 4).map((w, i) => `<tr class="quality-${w.grade === 'Strong' ? 'good' : 'neutral'}">
      <td>${i === 0 ? 'Best' : i + 1}</td><td>${fmt(w.startDate)} to ${fmt(w.endDate)}</td><td>${w.grade}</td>
      <td>${esc(w.mahadasha)} / ${esc(w.antardasha)}</td><td>${list(w.why)}</td><td>${w.against.length ? list(w.against) : 'None found'}</td></tr>`).join('');
    const more = r.windows.length > 4 ? `<p>${r.windows.length - 4} weaker period(s) not shown.</p>` : '';
    return `<h3>When</h3><div class="ed-table-wrap"><table><thead><tr><th>Rank</th><th>Period</th><th>Strength</th><th>Dasha</th><th>Why</th><th>Against</th></tr></thead><tbody>${rows}</tbody></table></div>${more}`;
  }

  function promiseBlock(r) {
    if (!r.promise) return '';
    const p = r.promise, [lt, lc] = LEVEL[p.level];
    const parts = [['From the Lagna', p.parts.lagna], ['From the Moon', p.parts.moon], ['Natural significator', p.parts.karaka], [`${r.event.varga} chart`, p.parts.varga]];
    return `<h3>Does the chart promise it? <span class="quality-${lc}" style="padding:2px 8px;border-radius:4px;">${lt}</span></h3>
      <div class="ed-table-wrap"><table><thead><tr><th>Seen from</th><th>Reading</th></tr></thead><tbody>${parts.map(([n, v]) => { const [t, c] = word(v); return `<tr class="quality-${c}"><td>${esc(n)}</td><td>${t}</td></tr>`; }).join('')}</tbody></table></div>
      <details open><summary>Evidence against (${p.bad.length})</summary>${p.bad.length ? list(p.bad) : '<p>None found.</p>'}</details>
      <details><summary>Evidence for (${p.good.length})</summary>${p.good.length ? list(p.good) : '<p>None found.</p>'}</details>`;
  }

  function significatorBlock(r) {
    const s = r.significators; if (!s) return '';
    const row = (t, names) => `<tr><td>${t}</td><td>${names.length ? names.map(n => `${esc(n)} (${esc(s.why[n].join('; '))})`).join('<br>') : 'None'}</td></tr>`;
    return `<details><summary>Planets used for timing</summary><div class="ed-table-wrap"><table><tbody>${row('Can give the event', s.primary)}${row('Can support it', s.secondary)}${row('Work against it', s.against)}</tbody></table></div>
      <p>A period counts only if the mahadasha or antardasha planet can give the event, the antardasha and pratyantardasha planets at least support it, and Jupiter and Saturn together activate the ${window.EventDecision.ordinal(r.house)} house or its lord.</p></details>`;
  }

  // --- Problem questions: court, money, loss, illness, operation ---
  const NOTE = { court: 'This is not legal advice.', money: '', loss: 'This is not financial advice.', illness: 'Do not delay or stop treatment because of this reading.', operation: 'Never delay an operation your doctor calls urgent because of this reading.' };
  function periodTable(title, items, good, empty) {
    if (!items.length) return `<h3>${title}</h3><p>${empty}</p>`;
    return `<h3>${title}</h3><div class="ed-table-wrap"><table><thead><tr><th>Period</th><th>Strength</th><th>Dasha</th><th>Why</th></tr></thead><tbody>${items.slice(0, 6).map(w =>
      `<tr class="quality-${good ? (w.grade === 'Strong' ? 'good' : 'neutral') : 'bad'}"><td>${fmt(w.startDate)} to ${fmt(w.endDate)}</td><td>${w.grade}</td><td>${esc(w.mahadasha)} / ${esc(w.antardasha)}</td><td>${list(w.why)}</td></tr>`).join('')}</tbody></table></div>${items.length > 6 ? `<p>${items.length - 6} later period(s) not shown.</p>` : ''}`;
  }
  function dayTable(title, days) {
    return `<h3>${title}</h3><div class="ed-table-wrap"><table><thead><tr><th>Date</th><th>Reading</th><th>For</th><th>Against</th></tr></thead><tbody>${days.map(d =>
      `<tr class="quality-${d.grade === 'Favourable' ? 'good' : d.grade === 'Mixed' ? 'neutral' : 'bad'}"><td>${fmt(d.date)}</td><td>${d.grade}</td><td>${d.good.length ? list(d.good) : 'None found'}</td><td>${d.bad.length ? list(d.bad) : 'None found'}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function problemBody(r, st) {
    const first = r.windows[0], bad = r.difficult[0], b = r.began, lines = [], op = r.eventId === 'operation', n = r.natal;
    if (r.now === 'difficult') lines.push('A difficult period is running now.'); else if (r.now === 'good') lines.push('A supporting period is running now.');
    if (!op && first) lines.push(`<strong>${{ court: 'First supporting period', loss: 'First gaining period', money: 'Relief first comes', illness: 'Improvement first comes' }[r.eventId]}: ${fmt(first.startDate)} to ${fmt(first.endDate)}</strong>`);
    if (!op && bad) lines.push(`${r.now === 'difficult' ? 'The current difficult period ends' : 'Next difficult period'}: ${r.now === 'difficult' ? fmt(bad.endDate) : `${fmt(bad.startDate)} to ${fmt(bad.endDate)}`}.`);
    if (b) lines.push(b.agrees ? `It began in ${esc(b.md)} / ${esc(b.ad)}, which this chart marks as troubling${b.cause.length ? ` (${b.cause.map(esc).join(', ')})` : ''}.${b.blockedUntil ? ` That antardasha runs until ${fmt(b.blockedUntil)}, so earlier relief is not counted.` : ''}`
      : `It began in ${esc(b.md)} / ${esc(b.ad)}, which this chart does not mark as troubling. Check the start date and birth time; treat this reading with more caution.`);
    if (r.onDate) lines.push(`The expected decision date falls in a ${{ good: 'supporting', difficult: 'difficult', neutral: 'neutral' }[r.onDate.state]} period.`);
    if (st) lines.push(st.stable ? `Birth time: the answer holds if the time is off by ${st.minutes} minutes.` : `<strong>Birth time matters here.</strong> ${st.changes.map(esc).join(' ')}`);
    const parts = n.parts.map(p => { const [t, c] = word(p.v), flip = { good: 'bad', bad: 'good', neutral: 'neutral' }; return `<tr class="quality-${p.against ? flip[c] : c}"><td>${esc(p.name)}</td><td>${t}</td></tr>`; }).join('');
    return `<div class="output-box pastel-blue" id="ed-answer"><span class="ed-verdict quality-${r.tone}">${esc(r.label)}</span><p>${esc(r.headline)}</p>
      ${lines.map(l => `<p>${l}</p>`).join('')}<p><em>Accuracy not yet measured against real cases. ${NOTE[r.eventId]}</em></p></div>
      ${r.advice.length ? `<h3>What to do</h3>${list(r.advice)}` : ''}
      ${op ? (r.dates && r.dates.length ? dayTable('Dates read', r.dates) : '') + (facts.urgency === 'urgent' ? '' : r.betterDays.length ? dayTable('Best days in the next 60', r.betterDays) : '<h3>Best days in the next 60</h3><p>No favourable day found, because the birth chart or the current period is weak for health. ' + (r.nextGood ? `The next supporting health period is ${fmt(r.nextGood.startDate)} to ${fmt(r.nextGood.endDate)}; ask the doctor whether waiting is safe.` : 'No supporting health period falls in the next 3 years.') + '</p>')
        : periodTable('Supporting periods', r.windows, true, `None in the next ${r.years} years.`) + periodTable('Difficult periods', r.difficult, false, `None in the next ${r.years} years.`)}
      <h3>What the birth chart shows</h3><div class="ed-table-wrap"><table><thead><tr><th>Factor</th><th>Strength</th></tr></thead><tbody>${parts}</tbody></table></div>
      <details open><summary>Evidence against (${n.bad.length})</summary>${n.bad.length ? list(n.bad) : '<p>None found.</p>'}</details>
      <details><summary>Evidence for (${n.good.length})</summary>${n.good.length ? list(n.good) : '<p>None found.</p>'}</details>
      ${r.notes.length ? `<h3>Assumptions</h3>${list(r.notes)}` : ''}`;
  }

  // Problem questions opened for this client; reports include only these.
  UI.askedAbout = id => { UI.currentFacts(); return asked.has(id); };
  // Facts for the chart on screen. A new chart is a new client, so earlier facts are dropped.
  UI.currentFacts = function () {
    if (chartRef !== state.chart) {
      chartRef = state.chart; asked = new Set();
      const sx = document.getElementById('snSex'); facts = { sex: sx && ['Male', 'Female'].includes(sx.value) ? sx.value : '' };
    }
    return facts;
  };

  UI.render = function () {
    const root = document.getElementById('ed-root'); if (!root) return;
    if (!state.chart) { root.innerHTML = '<p>Generate a chart on the "Chart &amp; Analysis" tab first.</p>'; return; }
    UI.currentFacts();
    const bundle = { chart: state.chart, dasha: state.dasha, shadbala: state.shadbala, ashtakvarga: computeAshtakvarga(state.chart.planets, state.chart.ascendant.longitude) };
    const opts = { from: new Date(), years };
    const r = window.EventDecision.evaluate(bundle, eventId, facts, opts), st = window.EventDecision.stability(bundle, eventId, facts, opts);
    asked.add(eventId);
    const best = r.windows[0];
    root.innerHTML = r.kind === 'problem' ? form() + problemBody(r, st) : `${form()}
      <div class="output-box pastel-blue" id="ed-answer">
        <span class="ed-verdict quality-${r.tone}">${esc(r.label)}</span>
        <p>${esc(r.headline)}</p>
        ${best ? `<p><strong>${r.code === 'unlikely' ? 'Best opening' : 'Best period'}: ${fmt(best.startDate)} to ${fmt(best.endDate)}</strong></p>` : ''}
        ${best && r.earliest !== best ? `<p>Earliest possible: ${fmt(r.earliest.startDate)} to ${fmt(r.earliest.endDate)} (${r.earliest.grade.toLowerCase()}).</p>` : ''}
        ${r.later ? `<p>Looking further ahead, the first supporting period is ${fmt(r.later.startDate)} to ${fmt(r.later.endDate)}.</p>` : ''}
        ${r.worst ? `<p>Least favourable: ${fmt(r.worst.startDate)} to ${fmt(r.worst.endDate)} (${esc(r.worst.mahadasha)} / ${esc(r.worst.antardasha)}).</p>` : ''}
        ${st ? (st.stable ? `<p>Birth time: the answer holds if the time is off by ${st.minutes} minutes.</p>` : `<p><strong>Birth time matters here.</strong> ${st.changes.map(esc).join(' ')}</p>`) : ''}
        <p><em>Accuracy not yet measured against real cases.${eventId === 'child' ? ' This is not a fertility assessment; keep following medical advice.' : ''}</em></p>
      </div>
      ${windowsTable(r)}${promiseBlock(r)}${significatorBlock(r)}
      ${r.notes.length ? `<h3>Assumptions</h3>${list(r.notes)}` : ''}`;
    root.querySelectorAll('[data-ed]').forEach(el => el.addEventListener('change', () => {
      const k = el.dataset.ed;
      if (el.type === 'date' && el.value && el.value < '1900') return; // year still being typed
      if (k === 'event') eventId = el.value; else if (k === 'years') years = Number(el.value); else facts[k] = el.value;
      UI.render();
      const again = root.querySelector(`[data-ed="${k}"]`); if (again) again.focus();
    }));
  };

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('.ed-open-link'); if (!a) return;
    e.preventDefault(); eventId = a.dataset.edEvent; document.getElementById('tabBtnEventDecision').click();
  });
  return UI;
})();
