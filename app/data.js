// HomeLedger data: the Alvarez family budget.
// One job: hold the example household's figures and the tiny store that
// persists them (localStorage, with an in-memory fallback when storage is
// unavailable, e.g. a hosted page that blocks it).

(function () {
  'use strict';

  var STORAGE_KEY = 'homeledger-v1';

  // The example household: Maya (teacher) and Tom (electrician), with Leo (9)
  // and Sofia (6). Every figure below is the example family's real plan for
  // the month, so every view of the site shows numbers, not placeholders.
  var FAMILY = {
    name: 'The Alvarez family',
    members: 'Maya & Tom, with Leo (9) and Sofia (6)',
    home: 'Maple Street apartment',
  };

  var CATEGORIES = [
    { id: 'housing', label: 'Housing', color: '#1d4a38', icon: '⌂' },
    { id: 'groceries', label: 'Groceries', color: '#4c8a3f', icon: '◍' },
    { id: 'transport', label: 'Transport', color: '#2e6f8e', icon: '➔' },
    { id: 'utilities', label: 'Utilities', color: '#8a6d2f', icon: '✦' },
    { id: 'kids', label: 'Kids & School', color: '#b4552d', icon: '✎' },
    { id: 'health', label: 'Health', color: '#7a4a8e', icon: '+' },
    { id: 'dining', label: 'Dining Out', color: '#c65d3b', icon: '◐' },
    { id: 'fun', label: 'Fun & Leisure', color: '#d9930d', icon: '★' },
    { id: 'clothing', label: 'Clothing', color: '#5a6b7a', icon: '◇' },
  ];

  var MONTHS = ['2026-10', '2026-11', '2026-12'];
  var CURRENT_MONTH = '2026-11';

  var MONTH_NAMES = {
    '2026-10': 'October 2026',
    '2026-11': 'November 2026',
    '2026-12': 'December 2026',
  };

  // Monthly plan: income sources and a budget per category.
  var PLANS = {
    '2026-10': {
      income: [
        { source: "Maya's salary (teacher)", amount: 4200 },
        { source: "Tom's salary (electrician)", amount: 3200 },
      ],
      budget: { housing: 1850, groceries: 700, transport: 360, utilities: 250, kids: 280, health: 180, dining: 220, fun: 160, clothing: 100 },
      savingsTarget: 1000,
    },
    '2026-11': {
      income: [
        { source: "Maya's salary (teacher)", amount: 4200 },
        { source: "Tom's salary (electrician)", amount: 3200 },
        { source: "Tom's overtime — weekend call-outs", amount: 180 },
      ],
      budget: { housing: 1850, groceries: 720, transport: 380, utilities: 260, kids: 310, health: 190, dining: 240, fun: 180, clothing: 120 },
      savingsTarget: 1100,
    },
    '2026-12': {
      income: [
        { source: "Maya's salary (teacher)", amount: 4200 },
        { source: "Tom's salary (electrician)", amount: 3200 },
        { source: 'Christmas bonus — Tom', amount: 450 },
      ],
      budget: { housing: 1850, groceries: 780, transport: 380, utilities: 280, kids: 340, health: 150, dining: 260, fun: 260, clothing: 200 },
      savingsTarget: 900,
    },
  };

  // Transactions: { id, date, desc, category, amount, kind }
  // kind is 'expense' or 'income'. Income rows here are the extra bits on top
  // of the plan (overtime, refunds); salaries live in the plan.
  var TRANSACTIONS = {
    '2026-10': [
      { id: 'o01', date: '2026-10-01', desc: 'Rent — Maple Street apartment', category: 'housing', amount: 1850, kind: 'expense' },
      { id: 'o02', date: '2026-10-01', desc: 'Electricity bill', category: 'utilities', amount: 121, kind: 'expense' },
      { id: 'o03', date: '2026-10-02', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 101, kind: 'expense' },
      { id: 'o04', date: '2026-10-03', desc: 'Bus passes (2)', category: 'transport', amount: 64, kind: 'expense' },
      { id: 'o05', date: '2026-10-04', desc: 'School lunch money — Leo & Sofia', category: 'kids', amount: 45, kind: 'expense' },
      { id: 'o06', date: '2026-10-05', desc: 'Petrol', category: 'transport', amount: 55, kind: 'expense' },
      { id: 'o07', date: '2026-10-06', desc: 'Takeaway — taco night', category: 'dining', amount: 29, kind: 'expense' },
      { id: 'o08', date: '2026-10-08', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 118, kind: 'expense' },
      { id: 'o09', date: '2026-10-09', desc: 'Water bill', category: 'utilities', amount: 58, kind: 'expense' },
      { id: 'o10', date: '2026-10-10', desc: 'Kids’ swimming lessons', category: 'kids', amount: 58, kind: 'expense' },
      { id: 'o11', date: '2026-10-12', desc: 'Petrol', category: 'transport', amount: 49, kind: 'expense' },
      { id: 'o12', date: '2026-10-13', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 94, kind: 'expense' },
      { id: 'o13', date: '2026-10-14', desc: 'Dentist — Sofia', category: 'health', amount: 70, kind: 'expense' },
      { id: 'o14', date: '2026-10-15', desc: 'Cinema — family film', category: 'fun', amount: 42, kind: 'expense' },
      { id: 'o15', date: '2026-10-16', desc: 'Internet bill', category: 'utilities', amount: 55, kind: 'expense' },
      { id: 'o16', date: '2026-10-18', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 107, kind: 'expense' },
      { id: 'o17', date: '2026-10-19', desc: 'Train tickets — grandparents’ visit', category: 'transport', amount: 68, kind: 'expense' },
      { id: 'o18', date: '2026-10-20', desc: 'Restaurant — Maya’s birthday', category: 'dining', amount: 74, kind: 'expense' },
      { id: 'o19', date: '2026-10-21', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 89, kind: 'expense' },
      { id: 'o20', date: '2026-10-22', desc: 'School trip — Sofia', category: 'kids', amount: 32, kind: 'expense' },
      { id: 'o21', date: '2026-10-24', desc: 'Pharmacy — vitamins', category: 'health', amount: 24, kind: 'expense' },
      { id: 'o22', date: '2026-10-25', desc: 'Petrol', category: 'transport', amount: 51, kind: 'expense' },
      { id: 'o23', date: '2026-10-26', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 103, kind: 'expense' },
      { id: 'o24', date: '2026-10-27', desc: 'New trainers — Leo', category: 'clothing', amount: 54, kind: 'expense' },
      { id: 'o25', date: '2026-10-28', desc: 'Streaming subscription', category: 'fun', amount: 15, kind: 'expense' },
      { id: 'o26', date: '2026-10-30', desc: 'Sold Leo’s old bike', category: 'fun', amount: 60, kind: 'income' },
    ],
    '2026-11': [
      { id: 'n01', date: '2026-11-01', desc: 'Rent — Maple Street apartment', category: 'housing', amount: 1850, kind: 'expense' },
      { id: 'n02', date: '2026-11-01', desc: 'Electricity bill', category: 'utilities', amount: 118, kind: 'expense' },
      { id: 'n03', date: '2026-11-02', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 96, kind: 'expense' },
      { id: 'n04', date: '2026-11-02', desc: 'Bus passes (2)', category: 'transport', amount: 64, kind: 'expense' },
      { id: 'n05', date: '2026-11-03', desc: 'School lunch money — Leo & Sofia', category: 'kids', amount: 45, kind: 'expense' },
      { id: 'n06', date: '2026-11-04', desc: 'Pharmacy — cold medicine', category: 'health', amount: 28, kind: 'expense' },
      { id: 'n07', date: '2026-11-05', desc: 'Petrol', category: 'transport', amount: 52, kind: 'expense' },
      { id: 'n08', date: '2026-11-06', desc: 'Takeaway pizza night', category: 'dining', amount: 34, kind: 'expense' },
      { id: 'n09', date: '2026-11-07', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 112, kind: 'expense' },
      { id: 'n10', date: '2026-11-08', desc: 'Cinema — family film', category: 'fun', amount: 46, kind: 'expense' },
      { id: 'n11', date: '2026-11-09', desc: 'Water bill', category: 'utilities', amount: 62, kind: 'expense' },
      { id: 'n12', date: '2026-11-10', desc: 'Kids’ swimming lessons', category: 'kids', amount: 58, kind: 'expense' },
      { id: 'n13', date: '2026-11-11', desc: 'Lunch out with colleagues', category: 'dining', amount: 18, kind: 'expense' },
      { id: 'n14', date: '2026-11-12', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 88, kind: 'expense' },
      { id: 'n15', date: '2026-11-13', desc: 'New school shoes — Sofia', category: 'clothing', amount: 42, kind: 'expense' },
      { id: 'n16', date: '2026-11-14', desc: 'Petrol', category: 'transport', amount: 48, kind: 'expense' },
      { id: 'n17', date: '2026-11-15', desc: 'Birthday present — Aunt Rosa', category: 'fun', amount: 35, kind: 'expense' },
      { id: 'n18', date: '2026-11-16', desc: 'Dentist check-up — Leo', category: 'health', amount: 65, kind: 'expense' },
      { id: 'n19', date: '2026-11-17', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 104, kind: 'expense' },
      { id: 'n20', date: '2026-11-18', desc: 'Internet bill', category: 'utilities', amount: 55, kind: 'expense' },
      { id: 'n21', date: '2026-11-19', desc: 'Train tickets — weekend visit', category: 'transport', amount: 72, kind: 'expense' },
      { id: 'n22', date: '2026-11-20', desc: 'Restaurant — anniversary dinner', category: 'dining', amount: 68, kind: 'expense' },
      { id: 'n23', date: '2026-11-21', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 91, kind: 'expense' },
      { id: 'n24', date: '2026-11-22', desc: 'Board games night supplies', category: 'fun', amount: 22, kind: 'expense' },
      { id: 'n25', date: '2026-11-23', desc: 'School trip — Leo', category: 'kids', amount: 38, kind: 'expense' },
      { id: 'n26', date: '2026-11-24', desc: 'Pharmacy — vitamins', category: 'health', amount: 19, kind: 'expense' },
      { id: 'n27', date: '2026-11-25', desc: 'Petrol', category: 'transport', amount: 45, kind: 'expense' },
      { id: 'n28', date: '2026-11-26', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 98, kind: 'expense' },
      { id: 'n29', date: '2026-11-26', desc: 'Streaming subscription', category: 'fun', amount: 15, kind: 'expense' },
      { id: 'n30', date: '2026-11-27', desc: 'Winter coats — Leo', category: 'clothing', amount: 78, kind: 'expense' },
    ],
    '2026-12': [
      { id: 'd01', date: '2026-12-01', desc: 'Rent — Maple Street apartment', category: 'housing', amount: 1850, kind: 'expense' },
      { id: 'd02', date: '2026-12-01', desc: 'Electricity bill', category: 'utilities', amount: 126, kind: 'expense' },
      { id: 'd03', date: '2026-12-02', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 118, kind: 'expense' },
      { id: 'd04', date: '2026-12-03', desc: 'Bus passes (2)', category: 'transport', amount: 64, kind: 'expense' },
      { id: 'd05', date: '2026-12-04', desc: 'Christmas presents — the kids', category: 'fun', amount: 86, kind: 'expense' },
      { id: 'd06', date: '2026-12-05', desc: 'Petrol', category: 'transport', amount: 54, kind: 'expense' },
      { id: 'd07', date: '2026-12-06', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 124, kind: 'expense' },
      { id: 'd08', date: '2026-12-07', desc: 'School Christmas fair', category: 'kids', amount: 28, kind: 'expense' },
      { id: 'd09', date: '2026-12-08', desc: 'Winter boots — Sofia', category: 'clothing', amount: 64, kind: 'expense' },
      { id: 'd10', date: '2026-12-09', desc: 'Takeaway pizza night', category: 'dining', amount: 36, kind: 'expense' },
      { id: 'd11', date: '2026-12-10', desc: 'Weekly shop — GreenMart', category: 'groceries', amount: 109, kind: 'expense' },
    ],
  };

  var GOALS = [
    { id: 'g1', name: 'Emergency fund', note: 'Three months of essentials, for the unexpected.', target: 8000, saved: 5250, monthly: 400 },
    { id: 'g2', name: 'Seaside holiday', note: 'A week by the sea next summer — Leo and Sofia are counting down.', target: 2400, saved: 1150, monthly: 250 },
    { id: 'g3', name: 'New washing machine', note: 'Ours is on its last spin. Replacing it before it floods the kitchen.', target: 900, saved: 640, monthly: 130 },
    { id: 'g4', name: 'Leo’s new bike', note: 'Leo has outgrown his — a bigger one for spring rides.', target: 320, saved: 210, monthly: 55 },
  ];

  function deepCopy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function seedState() {
    return {
      version: 1,
      month: CURRENT_MONTH,
      plans: deepCopy(PLANS),
      transactions: deepCopy(TRANSACTIONS),
      goals: deepCopy(GOALS),
      nextId: 1000,
    };
  }

  var memoryFallback = null;
  var storageWorks = null;

  function storageAvailable() {
    if (storageWorks !== null) return storageWorks;
    try {
      var test = '__homeledger_test__';
      window.localStorage.setItem(test, '1');
      window.localStorage.removeItem(test);
      storageWorks = true;
    } catch (e) {
      storageWorks = false;
    }
    return storageWorks;
  }

  function loadState() {
    if (storageAvailable()) {
      try {
        var raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.version === 1 && parsed.transactions) return parsed;
        }
      } catch (e) {
        // Corrupt or unreadable storage: fall through to the seed.
      }
    } else if (memoryFallback) {
      return memoryFallback;
    }
    var fresh = seedState();
    saveState(fresh);
    return fresh;
  }

  function saveState(state) {
    if (storageAvailable()) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return;
      } catch (e) {
        // Storage full or blocked mid-write: keep the in-memory copy.
      }
    }
    memoryFallback = state;
  }

  function resetState() {
    var fresh = seedState();
    saveState(fresh);
    return fresh;
  }

  function categoryById(id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return { id: id, label: id, color: '#888888', icon: '•' };
  }

  function monthLabel(month) {
    return MONTH_NAMES[month] || month;
  }

  function monthShort(month) {
    return monthLabel(month).replace(' 2026', '');
  }

  function sumIncome(plan, extraIncome) {
    var total = 0;
    plan.income.forEach(function (row) { total += row.amount; });
    return total + (extraIncome || 0);
  }

  function monthTotals(state, month) {
    var plan = state.plans[month];
    var rows = state.transactions[month] || [];
    var byCategory = {};
    var spent = 0;
    var extraIncome = 0;
    rows.forEach(function (t) {
      if (t.kind === 'expense') {
        spent += t.amount;
        byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
      } else {
        extraIncome += t.amount;
      }
    });
    var planned = 0;
    CATEGORIES.forEach(function (c) { planned += plan.budget[c.id] || 0; });
    var income = sumIncome(plan, extraIncome);
    return {
      income: income,
      spent: spent,
      planned: planned,
      byCategory: byCategory,
      remaining: income - spent,
      leftToSpend: income - spent - plan.savingsTarget,
      savingsTarget: plan.savingsTarget,
      savedThisMonth: Math.max(0, income - spent),
    };
  }

  function fmt(amount) {
    var n = Math.round(amount * 100) / 100;
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function pct(part, whole) {
    if (!whole) return 0;
    return Math.round((part / whole) * 100);
  }

  window.HL = {
    FAMILY: FAMILY,
    CATEGORIES: CATEGORIES,
    MONTHS: MONTHS,
    CURRENT_MONTH: CURRENT_MONTH,
    seedState: seedState,
    loadState: loadState,
    saveState: saveState,
    resetState: resetState,
    categoryById: categoryById,
    monthLabel: monthLabel,
    monthShort: monthShort,
    monthTotals: monthTotals,
    fmt: fmt,
    pct: pct,
  };
})();
