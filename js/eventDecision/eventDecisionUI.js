/* "Ask a Question" tab — the question list with every verdict at a glance,
   and one page per answer.
   All decisions are made in eventDecisionEngine.js; this file only displays. */
window.EventDecisionUI = (function () {
  const UI = {};
  let chartKey = null, eventId = null, years = 10, facts = {}, asked = new Set(), level = 'full';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmt = d => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const list = items => `<ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  const select = (key, label, value, options) => `<label>${esc(label)}<select data-ed="${key}">${options.map(([v, t]) =>
    `<option value="${esc(v)}"${String(value || '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const LEVEL = { promised: ['Promised', 'good'], delayed: ['Promised, with delay', 'neutral'], weak: ['Weak', 'bad'], denied: ['Not promised', 'bad'] };
  const word = v => (v >= 0.25 ? ['Strong', 'good'] : v >= 0 ? ['Fair', 'neutral'] : v >= -0.25 ? ['Weak', 'bad'] : ['Very weak', 'bad']);

  // Questions by area, with the words that find them in the search box.
  const GROUPS = [
    ['Family', { marriage: 'marry married wedding wife husband spouse remarriage remarry shaadi vivah', child: 'children baby pregnancy pregnant conceive birth kids santan', love: 'boyfriend girlfriend partner romance affair dating relation', separation: 'divorce divorced breakup break separate separated talaq husband wife marital trouble problems' }],
    ['Work', { job: 'employment work career service interview employer change switch naukri', promotion: 'promoted raise increment appraisal rise career', business: 'startup company shop trade self employed entrepreneur' }],
    ['Home and vehicle', { property: 'home flat apartment land plot buy buying own purchase makaan', sale: 'sell selling sold house flat land home plot', vehicle: 'car bike scooter motorcycle auto buy buying purchase gaadi' }],
    ['Money', { money: 'debt loan poverty poor emi financial finance problems trouble relief repay clear cleared', loss: 'lose losing losses fraud theft cheated investment speculation shares financial finance', inheritance: 'inherit legacy will ancestral family settlement estate' }],
    ['Legal', { court: 'legal lawsuit litigation judge police dispute trial verdict lawyer mukadma' }],
    ['Health', { illness: 'disease sick sickness health cure cured recovery recover ill bimari', operation: 'surgery surgeon surgical hospital' }],
    ['Travel and study', { abroad: 'foreign visa travel overseas immigration migrate settle country trip', education: 'study college university degree admission exam masters phd course education' }]
  ];
  const STOP = new Set('a an and any at be by can case date do does for from get go going happen have how i if in is it me my of on or our over should success successful the there this to we what when which will with you your end ends ahead pass well'.split(' '));
  const eventOf = id => window.EVENT_DECISION_RULES.events[id] || window.EVENT_DECISION_RULES.problems[id];
  const wordsOf = t => t.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  // Every word typed must belong to a question; otherwise the nearest ones are offered as such.
  UI.search = function (text) {
    const typed = wordsOf(text), q = typed.filter(w => !STOP.has(w)), all = GROUPS.flatMap(([, g]) => Object.keys(g));
    if (!q.length) return { full: typed.includes('case') ? ['court'] : all, near: [] };
    const hits = GROUPS.flatMap(([, g]) => Object.entries(g).map(([id, extra]) => {
      const own = wordsOf(`${eventOf(id).label} ${eventOf(id).question} ${extra}`).filter(w => !STOP.has(w));
      return { id, n: q.filter(w => own.some(o => (w.length > 2 ? o.startsWith(w) || (o.length > 3 && w.startsWith(o)) : o === w))).length };
    })).filter(h => h.n);
    return { full: hits.filter(h => h.n === q.length).map(h => h.id), near: hits.filter(h => h.n < q.length).map(h => h.id) };
  };

  const levelSelect = () => select('level', 'Wording', level, [['full', 'Full truth (astrologer)'], ['client', 'Mellowed (client)']]);
  const yearsSelect = () => select('years', 'Look ahead', years, [[5, '5 years'], [10, '10 years'], [15, '15 years'], [20, '20 years']]);
  function form() {
    const f = [levelSelect()];
    const date = (key, label) => f.push(`<label>${label}<input type="date" data-ed="${key}" value="${esc(facts[key] || '')}"></label>`);
    if (eventId !== 'operation') f.push(yearsSelect());
    if (eventId === 'marriage' || eventId === 'child') f.push(select('sex', 'Sex', facts.sex, [['', 'Not given'], ['Female', 'Female'], ['Male', 'Male']]));
    if (['marriage', 'love', 'separation'].includes(eventId)) f.push(select('maritalStatus', 'Marital status', facts.maritalStatus, [['', 'Not given'], ['single', 'Never married'], ['married', 'Married'], ['divorced', 'Divorced'], ['widowed', 'Widowed']]));
    if (eventId === 'child') f.push(select('children', 'Children already born', facts.children, [['', 'None'], ['1', '1'], ['2', '2'], ['3', '3 or more']]));
    if (eventId === 'property') f.push(select('funding', 'Payment', facts.funding, [['', 'Not given'], ['own', 'Own funds'], ['loan', 'With a loan']]));
    if (eventId === 'promotion' || eventId === 'business') f.push(select('work', 'Client is now', facts.work, [['', 'Not given'], ['employed', 'In a job'], ['unemployed', 'Not working'], ['business', 'In business']]));
    if (eventId === 'sale') f.push(select('owns', 'Owns a property', facts.owns, [['', 'Not given'], ['yes', 'Yes'], ['no', 'No']]));
    if (eventId === 'abroad') f.push(select('purpose', 'Purpose', facts.purpose, [['', 'To live, work or study'], ['visit', 'A visit']]));
    if (eventId === 'separation') date('start_separation', 'Trouble began');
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
    return `<h3>Evidence: does the chart promise it? <span class="quality-${lc}" style="padding:2px 8px;border-radius:4px;">${lt}</span></h3>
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
  function periodTable(title, items, good, empty) {
    if (!items.length) return `<h3>${title}</h3><p>${empty}</p>`;
    return `<h3>${title}</h3><div class="ed-table-wrap"><table><thead><tr><th>Period</th><th>Strength</th><th>Dasha</th><th>Why</th></tr></thead><tbody>${items.slice(0, 6).map(w =>
      `<tr class="quality-${good ? (w.grade === 'Strong' ? 'good' : 'neutral') : 'bad'}"><td>${fmt(w.startDate)} to ${fmt(w.endDate)}</td><td>${w.grade}</td><td>${esc(w.mahadasha)} / ${esc(w.antardasha)}</td><td>${list(w.why)}</td></tr>`).join('')}</tbody></table></div>${items.length > 6 ? `<p>${items.length - 6} later period(s) not shown.</p>` : ''}`;
  }
  function dayTable(title, days) {
    return `<h3>${title}</h3><div class="ed-table-wrap"><table><thead><tr><th>Date</th><th>Reading</th><th>For</th><th>Against</th></tr></thead><tbody>${days.map(d =>
      `<tr class="quality-${d.grade === 'Favourable' ? 'good' : d.grade === 'Mixed' ? 'neutral' : 'bad'}"><td>${fmt(d.date)}</td><td>${d.grade}</td><td>${d.good.length ? list(d.good) : 'None found'}</td><td>${d.bad.length ? list(d.bad) : 'None found'}</td></tr>`).join('')}</tbody></table></div>`;
  }
  function problemBody(r) {
    if (r.code === 'na') return '';
    const op = r.eventId === 'operation', n = r.natal;
    const parts = n.parts.map(p => { const [t, c] = word(p.v), flip = { good: 'bad', bad: 'good', neutral: 'neutral' }; return `<tr class="quality-${p.against ? flip[c] : c}"><td>${esc(p.name)}</td><td>${t}</td></tr>`; }).join('');
    return `
      ${op ? (r.dates && r.dates.length ? dayTable('Dates read', r.dates) : '') + (facts.urgency === 'urgent' ? '' : r.betterDays.length ? dayTable('Best days in the next 60', r.betterDays) : '<h3>Best days in the next 60</h3><p>No favourable day found, because the birth chart or the current period is weak for health. ' + (r.nextGood ? `The next supporting health period is ${fmt(r.nextGood.startDate)} to ${fmt(r.nextGood.endDate)}; ask the doctor whether waiting is safe.` : 'No supporting health period falls in the next 3 years.') + '</p>')
        : periodTable('Supporting periods', r.windows, true, `None in the next ${r.years} years.`) + periodTable('Difficult periods', r.difficult, false, `None in the next ${r.years} years.`)}
      ${doBlock(r.advice)}
      <h3>Evidence: what the birth chart shows</h3><div class="ed-table-wrap"><table><thead><tr><th>Factor</th><th>Strength</th></tr></thead><tbody>${parts}</tbody></table></div>
      <details open><summary>Evidence against (${n.bad.length})</summary>${n.bad.length ? list(n.bad) : '<p>None found.</p>'}</details>
      <details><summary>Evidence for (${n.good.length})</summary>${n.good.length ? list(n.good) : '<p>None found.</p>'}</details>
      `;
  }
  const doBlock = advice => (advice.length ? `<h3>What to do</h3>${list(advice)}` : '');
  // How far to trust it: birth time, testing and assumptions.
  function sureBlock(r, text) {
    const birth = text.lines.filter(l => l.birthTime);
    return `<h3>How sure is this?</h3><ul id="ed-sure">${birth.map(l => `<li>${l.strong ? `<strong>${esc(l.text)}</strong>` : esc(l.text)}</li>`).join('')}
      <li><strong>Not yet tested.</strong> No hit rate has been measured against real past cases.</li>${r.notes.map(n => `<li>Assumption: ${esc(n)}</li>`).join('')}</ul>`;
  }

  // --- Shared answer box and the client version ---
  const answerBox = t => `<div class="output-box pastel-blue" id="ed-answer"><span class="ed-verdict quality-${t.tone}">${esc(t.label)}</span><p>${esc(t.headline)}</p>
    ${t.lines.filter(l => !(l.birthTime && t.level === 'full')).map(l => `<p>${l.strong ? `<strong>${esc(l.text)}</strong>` : esc(l.text)}</p>`).join('')}
    <p><em>${t.level === 'full' ? '' : 'This is astrological guidance, not a certainty. '}${esc(t.note)}</em></p></div>`;
  const clientBody = t => (t.periods.length ? `<h3>Periods</h3><div class="ed-table-wrap"><table><thead><tr><th>Period</th><th>Reading</th></tr></thead><tbody>${t.periods.map(p =>
    `<tr class="quality-${p.tone}"><td>${fmt(p.startDate)} to ${fmt(p.endDate)}</td><td>${esc(p.label)}</td></tr>`).join('')}</tbody></table></div>` : '') + (t.advice.length ? `<h3>What to do</h3>${list(t.advice)}` : '');
  const leftOutBlock = c => `<details id="ed-left-out"><summary>What the client version softens or leaves out (${c.softened.length + c.leftOut.length})</summary>
    ${c.softened.length ? `<div class="ed-table-wrap"><table><thead><tr><th>Full truth</th><th>Client version</th></tr></thead><tbody>${c.softened.map(x => `<tr><td>${esc(x.full)}</td><td>${esc(x.client)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${c.leftOut.length ? `<p><strong>Left out</strong></p>${list(c.leftOut)}` : ''}</details>`;

  // The horizon used for a question already opened, so reports match the screen.
  UI.yearsFor = id => (UI.askedAbout(id) ? years : 5);
  // Problem questions opened for this client; reports include only these.
  UI.askedAbout = id => { UI.currentFacts(); return asked.has(id); };
  const nowKey = () => { const c = state.chart; return c ? [+c.birthUtc, c.latitude, c.longitude].join() : null; };
  // Facts for the chart on screen. A new birth is a new client, so earlier facts are dropped.
  UI.currentFacts = function () {
    if (chartKey !== nowKey()) {
      chartKey = nowKey(); asked = new Set(); eventId = null; glance = { key: '', rows: [] };
      const sx = document.getElementById('snSex'); facts = { sex: sx && ['Male', 'Female'].includes(sx.value) ? sx.value : '' };
    }
    return facts;
  };
  // Called when a chart is generated or a native is loaded: start from the question list.
  UI.open = function () { chartKey = null; document.getElementById('tabBtnEventDecision').click(); };

  const makeBundle = () => ({ chart: state.chart, dasha: state.dasha, shadbala: state.shadbala, ashtakvarga: computeAshtakvarga(state.chart.planets, state.chart.ascendant.longitude) });
  function born() {
    const c = state.chart, tz = c.birthTimeZoneInfo || {}, o = { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
    return tz.mode === 'iana' ? c.birthUtc.toLocaleString('en-GB', Object.assign({ timeZone: tz.zone }, o))
      : new Date(+c.birthUtc + (tz.offsetMinutes || 0) * 6e4).toLocaleString('en-GB', Object.assign({ timeZone: 'UTC' }, o));
  }

  // --- The question list ---
  let query = '', glance = { key: '', rows: [] };
  const qButton = id => `<button type="button" class="ed-q" data-ask="${id}">${esc(eventOf(id).question)}</button>`;
  function questionList() {
    const found = UI.search(query), has = id => found.full.includes(id);
    if (found.full.length) return GROUPS.filter(([, g]) => Object.keys(g).some(has)).map(([name, g]) => `<div class="ed-group"><h3>${name}</h3>${Object.keys(g).filter(has).map(qButton).join('')}</div>`).join('');
    return `<div class="ed-group"><p>There are no rules for this question yet, so it is not answered.${found.near.length ? ' The closest questions are:' : ' Clear the search box to see the questions that are covered.'}</p>${found.near.map(qButton).join('')}</div>`;
  }
  // Every verdict in one table. Looking here does not count as asking, so reports stay limited to questions opened.
  function glanceTable() {
    const key = JSON.stringify([chartKey, facts, level, years, new Date().toDateString()]);
    if (glance.key !== key) {
      const bundle = makeBundle(), opts = { from: new Date(), years };
      glance = { key, rows: GROUPS.flatMap(([, g]) => Object.keys(g)).map(id => {
        const r = window.EventDecision.evaluate(bundle, id, facts, opts), t = window.EventDecision.wording(r, level, null), care = id === 'loss' || id === 'separation', w = care ? r.difficult[0] : r.windows[0] || r.later;
        return { id, problem: r.kind === 'problem', tone: t.tone, label: t.label, when: r.code === 'needsDate' ? 'Open to add the date' : id === 'operation' ? `${r.dates.length} date(s) read` : w ? `${care ? 'Take care: ' : ''}${fmt(w.startDate)} to ${fmt(w.endDate)}${w === r.later ? ' (later)' : ''}` : r.code === 'na' ? '' : 'None shown' };
      }) };
    }
    const rows = problem => glance.rows.filter(x => x.problem === problem).map(x => `<tr class="quality-${x.tone}"><td><button type="button" class="ed-link" data-ask="${x.id}">${esc(eventOf(x.id).question)}</button></td><td>${esc(x.label)}</td><td>${esc(x.when)}</td></tr>`).join('');
    const table = (id, head, body) => `<div class="ed-table-wrap"><table id="${id}"><thead><tr><th>Question</th><th>Answer</th><th>${head}</th></tr></thead><tbody>${body}</tbody></table></div>`;
    return `<h3>All answers at a glance</h3>${table('ed-glance', 'Best period', rows(false))}
      <h3>If the client has this problem</h3><p>These are read as if the problem exists. They do not say that it does.</p>${table('ed-glance-problems', 'First supporting period', rows(true))}`;
  }
  function renderHome(root) {
    root.innerHTML = `<p>Chart: born ${esc(born())}. Choose a question, or type it.</p>
      <label class="ed-search">Find a question<input type="search" id="ed-search" value="${esc(query)}" placeholder="For example: loan, surgery, marriage" autocomplete="off"></label>
      <div id="ed-questions" class="ed-groups" aria-live="polite">${questionList()}</div>
      <div class="ed-form">${levelSelect()}${yearsSelect()}</div>${glanceTable()}`;
    const box = root.querySelector('#ed-search');
    box.addEventListener('input', () => { query = box.value; root.querySelector('#ed-questions').innerHTML = questionList(); });
    box.addEventListener('keydown', e => { const hit = UI.search(query).full; if (e.key === 'Enter' && query.trim() && hit.length === 1) ask(hit[0]); });
  }

  // --- One answer ---
  function renderAnswer(root) {
    const bundle = makeBundle(), opts = { from: new Date(), years };
    const r = window.EventDecision.evaluate(bundle, eventId, facts, opts), st = window.EventDecision.stability(bundle, eventId, facts, opts);
    asked.add(eventId);
    const text = window.EventDecision.wording(r, level, st);
    root.innerHTML = `<p><button type="button" id="ed-back">&larr; All questions</button> <button type="button" data-ed-pdf="client">PDF for the client</button> <button type="button" data-ed-pdf="full">PDF with full truth</button> <span id="ed-pdf-msg" role="status"></span></p><h3 class="ed-title" id="ed-title" tabindex="-1">${esc(eventOf(eventId).question)}</h3><p>Chart: born ${esc(born())}</p>` + form() + answerBox(text) + (level === 'client' ? clientBody(text)
      : (r.kind === 'problem' ? problemBody(r) : `${windowsTable(r)}${doBlock(text.advice)}${promiseBlock(r)}${significatorBlock(r)}`) + sureBlock(r, text) + leftOutBlock(window.EventDecision.wording(r, 'client', st)));
    root.querySelectorAll('[data-ed-pdf]').forEach(b => b.addEventListener('click', async () => {
      const msg = root.querySelector('#ed-pdf-msg'); msg.textContent = 'Preparing the PDF…';
      try { await UI.answerPdf(r, st, b.dataset.edPdf === 'full'); msg.textContent = 'PDF downloaded.'; }
      catch (e) { console.error(e); msg.textContent = `The PDF could not be made: ${e.message}`; }
    }));
    root.querySelector('#ed-back').addEventListener('click', () => { eventId = null; query = ''; UI.render(); root.querySelector('#ed-search').focus(); });
  }
  // One answer as a short PDF. The name is printed only when the Natives form holds this same birth.
  UI.answerPdf = async function (r, st, full) {
    const val = id => document.getElementById(id).value.trim(), B = window.ReportsPdfBuilder, c = state.chart;
    const same = val('snBirthDate') === val('birthLocalDate') && val('snBirthTime').slice(0, 5) === val('birthLocalTime').slice(0, 5) && val('snBirthDate');
    const name = same ? val('snName') : '', south = document.getElementById('chartLayout').value === 'south', asc = c.ascendant.longitude;
    await B.load();
    const doc = await B.buildAnswerPdf({ question: eventOf(r.eventId).question, answer: window.EventDecision.wording(r, full ? 'full' : 'client', st), full, years: r.years, dates: r.dates,
      evidence: full ? r.promise || r.natal || null : null, notes: full ? r.notes : [], rows: [...(name ? [['Name', name]] : []), ['Born', born()], ['Ascendant / Moon sign', `${SIGNS[Math.floor(asc / 30)]} / ${SIGNS[Math.floor(c.planets.find(p => p.name === 'Moon').longitude / 30)]}`]],
      chartHtml: south ? renderSouthIndianChart('D1 (Rasi)', buildD1ChartData(c.planets, asc)) : renderNorthIndianChart('D1 (Rasi)', buildD1NorthIndian(c.planets, asc)) });
    B.download(doc, `Answer-${full ? 'FullTruth-' : ''}${r.eventId}-${(name || 'Client').replace(/[^a-z0-9]+/gi, '-')}-${new Date().toISOString().slice(0, 10)}.pdf`);
    return doc;
  };
  function ask(id) {
    eventId = id; UI.render();
    const t = document.getElementById('ed-title'); if (t) { t.focus({ preventScroll: true }); if (t.getBoundingClientRect().top < 0) t.scrollIntoView(); }
  }

  UI.render = function () {
    const root = document.getElementById('ed-root'); if (!root) return;
    if (!state.chart) { root.innerHTML = '<p>Generate a chart on the "Chart &amp; Analysis" tab first.</p>'; return; }
    UI.currentFacts();
    if (eventId) renderAnswer(root); else renderHome(root);
    root.querySelectorAll('[data-ed]').forEach(el => el.addEventListener('change', () => {
      const k = el.dataset.ed;
      if (el.type === 'date' && el.value && el.value < '1900') return; // year still being typed
      if (k === 'level') level = el.value; else if (k === 'years') years = Number(el.value); else facts[k] = el.value;
      UI.render();
      const again = root.querySelector(`[data-ed="${k}"]`); if (again) again.focus();
    }));
  };

  document.addEventListener('click', e => {
    const at = s => e.target.closest && e.target.closest(s), q = at('#ed-root [data-ask]'), a = at('.ed-open-link');
    if (q) ask(q.dataset.ask);
    if (a) { e.preventDefault(); UI.currentFacts(); eventId = a.dataset.edEvent; document.getElementById('tabBtnEventDecision').click(); }
  });
  return UI;
})();
