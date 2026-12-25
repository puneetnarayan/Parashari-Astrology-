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
  // soonest: among periods of the best grade the earliest is named best; otherwise the highest score is.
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
    },
    job: {
      label: 'New job / job change', question: 'When will I get a new job?', maxAge: 70,
      soonest: true, eventPhrase: 'a new job', house: 10, support: [2, 6, 11], contrary: [8, 12],
      karakas: ['Saturn'], varga: 'D10', cutoffs: { denied: -0.237, weak: -0.12, delayed: 0.041 }
    },
    promotion: { // the rise in gains that comes from position: 11th, with the 10th
      label: 'Promotion', question: 'When will I get a promotion?', maxAge: 70,
      soonest: true, eventPhrase: 'a promotion', house: 11, support: [5, 9, 10], contrary: [8, 12],
      karakas: ['Sun'], varga: 'D10', cutoffs: { denied: -0.177, weak: -0.025, delayed: 0.089 }
    },
    business: {
      label: 'Starting a business', question: 'When will I start my own business?',
      soonest: true, eventPhrase: 'a business of one\'s own', house: 7, support: [3, 10, 11], contrary: [6, 8, 12],
      karakas: ['Mercury'], varga: 'D10', cutoffs: { denied: -0.168, weak: -0.031, delayed: 0.077 }
    },
    sale: { // the 3rd is the 12th (parting with) from the 4th (property)
      label: 'Property sale', question: 'When will I sell my property?',
      soonest: true, eventPhrase: 'a property sale', house: 3, support: [4, 11, 12], contrary: [8],
      karakas: ['Mars'], varga: 'D4', cutoffs: { denied: -0.136, weak: -0.015, delayed: 0.108 }
    },
    vehicle: {
      label: 'Vehicle purchase', question: 'When will I buy a vehicle?',
      soonest: true, eventPhrase: 'a vehicle purchase', house: 4, support: [2, 9, 11], contrary: [3, 8, 12],
      karakas: ['Venus'], varga: 'D16', cutoffs: { denied: -0.198, weak: -0.076, delayed: 0.056 }
    },
    inheritance: {
      label: 'Inheritance', question: 'When will I receive an inheritance?',
      soonest: true, eventPhrase: 'an inheritance or family settlement', house: 8, support: [2, 4, 11], contrary: [6, 12],
      karakas: ['Saturn'], varga: 'D12', cutoffs: { denied: -0.108, weak: 0.015, delayed: 0.104 }
    },
    love: {
      label: 'Love relationship', question: 'When will I find a relationship?',
      soonest: true, eventPhrase: 'a new relationship', house: 5, support: [7, 11], contrary: [6, 8, 12],
      karakas: ['Venus'], varga: 'D9', cutoffs: { denied: -0.234, weak: -0.116, delayed: 0.025 }
    },
    abroad: {
      label: 'Going abroad', question: 'When will I go abroad?', minAge: 0,
      soonest: true, eventPhrase: 'going abroad', house: 12, support: [3, 7, 9], contrary: [4],
      visit: { house: 9, support: [3, 7, 12] }, // a trip, not a stay
      karakas: ['Rahu'], varga: 'D9', cutoffs: { denied: -0.177, weak: -0.075, delayed: 0.032 }
    },
    education: {
      label: 'Higher education', question: 'When will I get into higher studies?', minAge: 16,
      soonest: true, eventPhrase: 'higher studies', house: 9, support: [4, 5, 11], contrary: [8, 12],
      karakas: ['Jupiter', 'Mercury'], varga: 'D24', cutoffs: { denied: -0.19, weak: -0.076, delayed: 0.04 }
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
    separation: {
      label: 'Separation / divorce', question: 'Is my marriage at risk, and when will it ease?',
      relief: { 7: 1, 2: 0.7, 11: 0.7, 4: 0.5, 5: 0.5, 9: 0.4 }, trouble: { 6: 1, 8: 1, 12: 0.9 },
      karakas: ['Venus'], anchors: [7, 2], natal: { low: -0.147, mid: 0.001 }, hi: 0.593, lo: -0.167
    },
    operation: { label: 'Operation', question: 'Will my operation go well?', sameAs: 'illness' }
  },
  problemShares: {
    court: { low: 0.35, mid: 0.65, lo: 0.15, hi: 0.85 },
    money: { low: 0.25, mid: 0.6, lo: 0.15, hi: 0.85 },
    illness: { low: 0.15, mid: 0.5, lo: 0.15, hi: 0.85 },
    separation: { low: 0.12, mid: 0.4, lo: 0.12, hi: 0.85 }
  },
  // Classical Kalapurusha body parts: avoid operating while the Moon is in that sign.
  bodyParts: [['', 'Not given'], ['0', 'Head, brain'], ['1', 'Eyes, face, throat, neck'], ['2', 'Shoulders, arms, lungs'], ['3', 'Chest, breast, stomach'],
    ['4', 'Heart, upper back'], ['5', 'Abdomen, intestines'], ['6', 'Kidneys, lower back'], ['7', 'Pelvis, reproductive organs'], ['8', 'Hips, thighs'],
    ['9', 'Knees, joints, bones'], ['10', 'Lower legs, ankles'], ['11', 'Feet']],
  // Share of random charts placed at or below each cut-off.
  calibrationShares: {
    marriage: { denied: 0.04, weak: 0.15, delayed: 0.45 },
    property: { denied: 0.08, weak: 0.25, delayed: 0.55 },
    child: { denied: 0.05, weak: 0.17, delayed: 0.45 },
    job: { denied: 0.03, weak: 0.13, delayed: 0.45 },
    promotion: { denied: 0.05, weak: 0.22, delayed: 0.5 },
    business: { denied: 0.15, weak: 0.4, delayed: 0.65 },
    sale: { denied: 0.1, weak: 0.3, delayed: 0.6 },
    vehicle: { denied: 0.05, weak: 0.2, delayed: 0.5 },
    inheritance: { denied: 0.15, weak: 0.4, delayed: 0.65 },
    love: { denied: 0.04, weak: 0.17, delayed: 0.45 },
    abroad: { denied: 0.1, weak: 0.3, delayed: 0.6 },
    education: { denied: 0.08, weak: 0.25, delayed: 0.55 }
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
