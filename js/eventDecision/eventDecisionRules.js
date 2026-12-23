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
  // --- Problem questions (eventDecisionProblems.js) ---
  // Every period gets one signed score: relief houses add, trouble houses
  // subtract. `hi` / `lo` mark good and difficult periods, `natal` grades the
  // birth chart. House roles are Parashari; numbers are application judgement,
  // set from random charts by tests/calibrate-problems.js.
  problems: {
    court: {
      label: 'Court case', question: 'Will I win my court case, and when?',
      relief: { 6: 1, 11: 1, 9: 0.5, 10: 0.5, 1: 0.5 }, trouble: { 12: 1, 8: 0.8, 7: 0.7 },
      defendantTrouble: { 12: 1.2, 8: 1.1, 7: 0.7 }, karakas: ['Mars'], anchors: [6, 11],
      natal: { low: -0.005, mid: 0.186 }, hi: 0.573, lo: -0.112
    },
    money: {
      label: 'Poverty / debt', question: 'When will my money troubles end?',
      relief: { 2: 1, 11: 1, 5: 0.6, 9: 0.7, 10: 0.5 }, trouble: { 12: 1, 8: 0.8, 6: 0.8 },
      karakas: ['Jupiter'], anchors: [2, 11], natal: { low: -0.084, mid: 0.058 }, hi: 0.603, lo: -0.093
    },
    loss: {
      label: 'Monetary loss', question: 'Is a money loss ahead, and when will it pass?',
      sameAs: 'money'
    },
    illness: {
      label: 'Illness', question: 'When will I recover from my illness?',
      relief: { 1: 1, 5: 0.6, 9: 0.6, 11: 0.8, 10: 0.3 }, trouble: { 6: 1, 8: 1, 12: 0.8, 2: 0.3, 7: 0.3 },
      karakas: ['Sun', 'Moon'], anchors: [1, 5], natal: { low: -0.143, mid: 0.044 }, hi: 0.468, lo: -0.234
    },
    operation: { label: 'Operation', question: 'Will my operation go well?', sameAs: 'illness' }
  },
  problemShares: {
    court: { low: 0.35, mid: 0.65, lo: 0.15, hi: 0.85 },
    money: { low: 0.25, mid: 0.6, lo: 0.15, hi: 0.85 },
    illness: { low: 0.15, mid: 0.5, lo: 0.15, hi: 0.85 }
  },
  // Classical Kalapurusha body parts: avoid operating while the Moon is in that sign.
  bodyParts: [['', 'Not given'], ['0', 'Head, brain'], ['1', 'Eyes, face, throat, neck'], ['2', 'Shoulders, arms, lungs'], ['3', 'Chest, breast, stomach'],
    ['4', 'Heart, upper back'], ['5', 'Abdomen, intestines'], ['6', 'Kidneys, lower back'], ['7', 'Pelvis, reproductive organs'], ['8', 'Hips, thighs'],
    ['9', 'Knees, joints, bones'], ['10', 'Lower legs, ankles'], ['11', 'Feet']],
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
