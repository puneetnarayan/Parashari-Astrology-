/* "Ask a Question" tab — client facts form and verdict screen.
   All decisions are made in eventDecisionEngine.js; this file only displays. */
window.EventDecisionUI = (function () {
  const UI = {};
  let chartRef = null, eventId = 'marriage', years = 10, facts = {};
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmt = d => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const list = items => `<ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  const select = (key, label, value, options) => `<label>${esc(label)}<select data-ed="${key}">${options.map(([v, t]) =>
    `<option value="${esc(v)}"${String(value || '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const LEVEL = { promised: ['Promised', 'good'], delayed: ['Promised, with delay', 'neutral'], weak: ['Weak', 'bad'], denied: ['Not promised', 'bad'] };
  const word = v => (v >= 0.25 ? ['Strong', 'good'] : v >= 0 ? ['Fair', 'neutral'] : v >= -0.25 ? ['Weak', 'bad'] : ['Very weak', 'bad']);

  function form() {
    const events = window.EVENT_DECISION_RULES.events, f = [];
    f.push(select('event', 'Question', eventId, Object.keys(events).map(k => [k, events[k].question])));
    f.push(select('years', 'Look ahead', years, [[5, '5 years'], [10, '10 years'], [15, '15 years'], [20, '20 years']]));
    f.push(select('sex', 'Sex', facts.sex, [['', 'Not given'], ['Female', 'Female'], ['Male', 'Male']]));
    if (eventId === 'marriage') f.push(select('maritalStatus', 'Marital status', facts.maritalStatus, [['', 'Not given'], ['single', 'Never married'], ['married', 'Married'], ['divorced', 'Divorced'], ['widowed', 'Widowed']]));
    if (eventId === 'child') f.push(select('children', 'Children already born', facts.children, [['', 'None'], ['1', '1'], ['2', '2'], ['3', '3 or more']]));
    if (eventId === 'property') f.push(select('funding', 'Payment', facts.funding, [['', 'Not given'], ['own', 'Own funds'], ['loan', 'With a loan']]));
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

  // Facts for the chart on screen. A new chart is a new client, so earlier facts are dropped.
  UI.currentFacts = function () {
    if (chartRef !== state.chart) {
      chartRef = state.chart;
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
    const best = r.windows[0];
    root.innerHTML = `${form()}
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
