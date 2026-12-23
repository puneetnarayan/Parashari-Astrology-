/* =========================================================
   EVENT DECISION — rule configuration (data only).
   One entry per question. The engine (eventDecisionEngine.js) applies the
   same steps to every event: applicability -> natal promise -> dasha
   permission -> Jupiter+Saturn trigger -> verdict.

   PROVENANCE: houses, lords, karakas and vargas are standard Parashari
   significations. The "12th from the event house" contrary rule is
   Bhavat Bhavam. Later children from the 7th/9th house is the usual
   "3rd from the previous child" rule. The numeric weights and the promise
   cut-offs are this application's own judgement: they are NOT classical
   and NOT yet validated against real cases (see
   docs/accuracy/INTERPRETATION_ACCURACY_PLAN.md, section 5).
   ========================================================= */
window.EVENT_DECISION_RULES = {
  // Promise cut-offs, on the -1..+1 promise scale. Set so that, across a large
  // sample of random charts, refusals stay about as rare as in real life.
  // Regenerate with: node tests/calibrate-promise.js
  events: {
    marriage: {
      label: 'Marriage', question: 'When will I get married?',
      eventPhrase: 'marriage', house: 7, support: [2, 11], contrary: [6, 8, 12],
      karakas: ['Venus'], karakasFemale: ['Venus', 'Jupiter'], varga: 'D9',
      cutoffs: { denied: -0.251, weak: -0.138, delayed: 0.022 }
    },
    property: {
      label: 'House / property purchase', question: 'When will I buy a house?',
      eventPhrase: 'a property purchase', house: 4, support: [2, 11], contrary: [3, 8],
      karakas: ['Mars'], varga: 'D4',
      cutoffs: { denied: -0.165, weak: -0.058, delayed: 0.075 }
    },
    child: {
      label: 'Child', question: 'When will I have a child?',
      eventPhrase: 'the birth of a child', house: 5, support: [2, 9, 11], contrary: [4, 6, 8, 12],
      karakas: ['Jupiter'], varga: 'D7',
      cutoffs: { denied: -0.224, weak: -0.114, delayed: 0.012 }
    }
  },
  // Share of random charts placed at or below each cut-off.
  calibrationShares: {
    marriage: { denied: 0.04, weak: 0.15, delayed: 0.45 },
    property: { denied: 0.08, weak: 0.25, delayed: 0.55 },
    child: { denied: 0.05, weak: 0.17, delayed: 0.45 }
  },
  promiseWeights: { house: 0.25, lord: 0.35, karaka: 0.2, varga: 0.2 },
  lensWeights: { lagna: 0.65, moon: 0.35 },
  // Minimum dasha + transit score for a period to count as a window.
  minWindowScore: 4,
  strongWindowScore: 7,
  minWindowDays: 20,
  joinGapDays: 45, // shorter breaks inside one antardasha are shown as one period
  scanStepDays: 10,
  maxLookaheadYears: 25
};
