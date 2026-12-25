# Interpretation accuracy: audit and plan

## Status

Phases 1 to 4 are done (sections 2 to 4 below describe the app *before* that work).

- **Calculation:** 10 charts checked against PyJHora (follows Jagannatha Hora). Planets within 0.02 degrees, all D4/D7/D9
  signs and all antardasha lords match, dates within 1 day given the same year length. Date conventions: this app uses a fixed 365.25-day year;
  programs using true solar years differ by a few days. Rahu/Ketu are the mean node.
- **Decision engine** (`js/eventDecision/`, "Ask a Question" tab): marriage, property, child. On 300 random charts over 10
  years, windows cover about 8% of the period; 17% to 26% get "Unlikely" or "Not indicated" and another 13% to 15% "Not in this period".
- **Reports** use the same verdicts for these three topics.
- **Problem questions** (`eventDecisionProblems.js`): court case, poverty/debt, monetary loss, illness, operation. Each period
  gets one signed score, relief minus trouble, so good and difficult periods cannot overlap. If the antardasha that brought the
  problem is still running, relief is not counted until it ends. On 150 random charts supporting periods cover 12% to 16% of
  10 years, and every verdict, including the unfavourable ones, occurs. Reports include these only if asked for that client.
- **Two wordings** (`eventDecisionWording.js`): full truth and mellowed, from one verdict. On screen the full view lists all that the
  client version softens or leaves out. The Layman PDF defaults to mellowed; full-truth PDFs are stamped on every page.
  `tests/wording.test.js` checks that every verdict keeps its meaning and dates in both.
- **Not done:** the partner's chart is not used for child questions. Old engines for other events are still unselective.
- **Tests:** `node --test tests/*.test.js`, `node tests/browser-check.js`, `node tests/ui-check.js`.
- The promise cut-offs are set to plausible refusal rates on random charts. That is not evidence of accuracy; section 5 is.

## 1. What was tested

The live code was run in a browser on 80 random birth charts (adults aged 22 to 50), with a
5-year horizon (15 years for marriage). Scripts are in this folder.

| Event engine | Share of the horizon marked as a "window" (typical chart) | Charts given no window |
|---|---|---|
| Marriage | 100% of the 15 years qualifies before ranking | 0 of 80 |
| Property, childbirth, legal, debt relief, financial gain, divorce, health recovery, job change, promotion | 100% each | 0 of 80 each |

- All 80 charts received divorce windows; 69 of 80 had one labelled "Supportive" or stronger.
- In 47 of 80 charts the top "buy property" and top "sell property" windows overlap.
- A 4-year-old and an 88-year-old both receive marriage and childbirth windows.

**Meaning: the planetary positions are sound, but the event verdicts barely depend on the chart.**
These tests measure selectivity, not predictive accuracy. Accuracy needs known life events (section 5).

## 2. Causes

1. **"Relevant" is too loose.** The legal engine accepts a dasha lord connected to any of houses 2-12, so
   98% of planets qualify (childbirth 82%, marriage 86%).
2. **Weak promise never stops a prediction.** Natal promise is calculated and shown, but does not veto or
   downgrade a window. No engine can answer "not indicated".
3. **Evidence is only ever added.** Contrary evidence does not subtract. Activity in the 6th house and
   victory in the 6th house look the same.
4. **Transit test nearly always passes.** Jupiter or Saturn touching any of 3-5 houses counts. It is sampled at
   one mid-point, and a merged window keeps only its first sub-period's reading.
5. **Strength is ignored.** Of 32 engines, 2 use Shadbala, 2 use Ashtakavarga, 2 use combustion, and none
   judges from the Moon as well as the Lagna.
6. **Nothing is asked about the client.** Age, marital status, children, and the actual case, illness or loan are unknown.
7. **Wording cannot say "bad".** The health engine replaces any sentence containing "surgery" or "disease".
   The legal engine never states who is favoured.

### Calculation errors to fix

| Error | Effect |
|---|---|
| Birth mahadasha: all 9 antardashas are squeezed into the remaining balance, instead of starting part-way through the sequence (`js/dasha/vimshottariDasha.js`, `computeVimshottariDasha`) | Wrong antardasha lord on 63% of sampled dates in that first mahadasha. Affects clients still in it (up to age 20) and any check against early-life events. Later mahadashas are correct. |
| Merged windows keep the first sub-period's transit, stage and strength | Label may not describe most of the window |
| Dignity has no friend/enemy sign level; cancellation of debilitation is not used in the event engines | Planet strength misjudged |

Example, 15 Jan 1990, 12:00, Delhi (Venus balance 8.64 years): the app starts with Venus-Venus.
The correct start is Venus-Jupiter to 5 Jul 1991, then Saturn, Mercury, Ketu.

## 3. Proposed design: one decision engine, used by every event

Each step can stop the prediction:

1. **Applicability** - age, status and the actual question.
2. **Promise** - house, its lord and the karaka, read from Lagna, Moon and the relevant varga, weighted by
   strength. Result: Promised / Promised with delay / Weak / Denied. Denied means no dates are given.
3. **Dasha permission** - MD or AD lord must be a *primary* significator; AD and PD lords must support.
   Lords of contrary houses subtract.
4. **Transit trigger** - Jupiter **and** Saturn both influence the house or its lord, scanned month by month,
   weighted by Ashtakavarga bindus.
5. **Verdict** - Yes / Yes with delay / Unlikely in this period / Not indicated, with best window, worst window,
   evidence for, evidence against, and what would change the answer.

**Prototype on 200 random charts** (steps 3 and 4 only):

| Event | Dasha only | Transit only | Both | Charts with no window in 5 years |
|---|---|---|---|---|
| Marriage | 23% | 34% | 8% | 40% |
| Property | 16% | 34% | 5% | 40% |
| Child | 20% | 32% | 7% | 39% |

Windows shrink from 100% of the period to 5-8%, and "not in the next five years" becomes a possible answer.

## 4. Rules by question

House numbers are from the Lagna, repeated from the Moon. Starting rules, to be tuned in section 5.

| Question | Must be present | Supports | Works against | Varga | Client facts needed |
|---|---|---|---|---|---|
| Marriage | 7th, 7th lord, Venus (Jupiter also for women) | 2, 11 | 6, 8, 12; Saturn on 7th = delay | D9 | Age, status, earlier marriage |
| House purchase | 4th, 4th lord, Mars | 2, 11; 6 for a loan | 3 (12th from 4th), 8 | D4 | Budget or loan, buy or build |
| Child | 5th, 5th lord, Jupiter | 2, 9, 11 | 4 (12th from 5th), 6, 8, 12; afflicted 5th | D7 of both partners | Partner's chart, age, treatment |
| Court case | 6th and 11th stronger than 7th and 12th = win; reverse = loss | 9 (judge), 10 (order) | 8, 12; stronger 7th lord (opponent) | D1, D6 optional | Plaintiff or defendant, filing date, next hearing |
| Poverty ending | 2nd, 11th and their lords | 5, 9, 10 | 6, 8, 12 linked to 2 or 11 | D2, D10 | Income, debts, when it began |
| Monetary loss | 8th or 12th linked to 2nd or 11th | 6 | Strong 2nd and 11th lords | D2 | Type of loss, amount at risk |
| Disease ending | 1st lord stronger than 6th lord; 5th and 11th active | 9 | 6, 8, 12; maraka periods prolong | D30 | Diagnosis, onset date, doctor's view |
| Operation | 1st, 5th, 11th supported on that date; Mars well placed | 9, Jupiter | 6, 8, 12 with afflicted Mars; Moon in the sign of the body part | D30 plus muhurta | Date options, elective or urgent |

"When will my problem end" needs the start date. The engine finds the dasha and transit that began the
problem, then the first period in which that combination ends **and** a relief combination starts.

## 5. Proving accuracy

1. Collect cases with reliable birth time and known dates: 50 to start, 200 or more before quoting accuracy.
   Include events that did **not** happen.
2. Tune rules on 70%, score on the untouched 30%.
3. Compare each engine with random dates of equal length. A rule that does not beat chance is removed.
4. Show the measured hit rate beside each verdict, or "not yet tested".

Birth time: a 5-minute change altered the D9 Lagna in 32% of sampled birth times, D7 in 31%, D4 in 19%. Verdicts
should be recalculated at plus and minus 5 minutes and flagged if they change.

## 6. Two disclosure levels, one verdict

The verdict is calculated once. Only the wording changes, and mellow wording must never reverse the meaning.

| Finding | Full truth (astrologer) | Mellowed (client) |
|---|---|---|
| Case likely lost | "Loss is indicated. The opponent is stronger until Mar 2028. Settle before Oct 2027." | "The other side has the advantage for now. A settlement before Oct 2027 looks better than a long fight." |
| Marriage denied or very late | "Promise is weak. No supporting period in the next 7 years." | "Marriage is not showing in the near term. Plan the next few years without depending on it." |
| Operation date poor | "Unfavourable date: complications and slow recovery indicated. Better: 12-20 May." | "If your surgeon says there is a choice of dates, 12-20 May looks better." |

- The astrologer view lists every point that was softened or withheld.
- Client PDFs default to mellowed. Full truth needs a deliberate switch and is marked on the page.
- Both levels: no death dates, no advice to refuse or delay treatment, no sex of an unborn child
  (illegal to communicate in India under the PCPNDT Act).
- "Full truth" means nothing the chart shows is hidden. It does not mean the prediction is certain.

## 7. Order of work

| Phase | Work | Done when |
|---|---|---|
| 1 | Fix calculation errors; add reference-chart tests | Matches a trusted program on 10 charts |
| 2 | Decision engine, client-facts form, marriage, property, child | Windows cover under 20% of the horizon; "not indicated" occurs |
| 3 | Court case, poverty/debt, loss, disease, operation | Same test; opposing events no longer share a top window |
| 4 | Full-truth and mellowed wording, on screen and in PDFs | Same verdict in both, checked automatically |
| 5 | Back-testing with real cases; tune or remove rules | Measured hit rate against chance shown per event |
| 6 | Fold the ~30 event tabs into one "Ask a question" screen; keep old tabs under Research | One question gives one answer |

Phase 6 is built: question list, one-page answers, all answers at a glance, Research menu, ten more questions and a
one-answer PDF. Phase 5 is waiting for real cases, so answers say "Not yet tested".

Rules of the ten added questions (Parashari houses; cut-offs from random charts, shares are application judgement):

| Question | House read | Supporting | Opposing | Significator | Varga |
|---|---|---|---|---|---|
| New job / job change | 10 | 2, 6, 11 | 8, 12 | Saturn | D10 |
| Promotion | 11 (gains from position) | 5, 9, 10 | 8, 12 | Sun | D10 |
| Own business | 7 | 3, 10, 11 | 6, 8, 12 | Mercury | D10 |
| Property sale | 3 (12th from the 4th) | 4, 11, 12 | 8 | Mars | D4 |
| Vehicle | 4 | 2, 9, 11 | 3, 8, 12 | Venus | D16 |
| Inheritance | 8 | 2, 4, 11 | 6, 12 | Saturn | D12 |
| Love relationship | 5 | 7, 11 | 6, 8, 12 | Venus | D9 |
| Going abroad to live / to visit | 12 / 9 | 3, 7, 9 / 3, 7, 12 | 4 | Rahu | D9 |
| Higher education | 9 | 4, 5, 11 | 8, 12 | Jupiter, Mercury | D24 |
| Separation / divorce | 7 and 2 | 7, 2, 11, 4, 5, 9 | 6, 8, 12 | Venus | D9 |

## 8. Before real clients use it

- **Privacy.** The saved-natives table is open to anyone holding the public key. That was accepted for birth data;
  it should be locked behind a login before illness, court or money details are stored.
- **Licence.** The README notes that Swiss Ephemeris is AGPL and must be reviewed before the app is hosted for others.
  Options: a commercial Swiss Ephemeris licence, or publishing the source under the AGPL.
