// HomeLedger app: routing, views and every control that does something.
// One job: render the five sections (dashboard, planner, tracker, goals,
// reports) from the state in data.js and wire up their forms and buttons.
// All state changes go through HL.saveState, so edits survive a refresh.

(function () {
  'use strict';

  var state = HL.loadState();
  var viewEl = document.getElementById('view');
  var monthLabelEl = document.getElementById('month-label');
  var editingId = null;
  var planSavedFlash = '';
  var trackerFilter = { category: 'all', kind: 'all', query: '' };

  function esc(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function currentRoute() {
    var hash = window.location.hash || '#/';
    var parts = hash.replace(/^#\//, '').split('/');
    return parts[0] || 'dashboard';
  }

  function monthIndex() {
    return HL.MONTHS.indexOf(state.month);
  }

  function setMonth(month) {
    if (HL.MONTHS.indexOf(month) === -1) return;
    state.month = month;
    editingId = null;
    HL.saveState(state);
    render();
  }

  function route() {
    return currentRoute();
  }

  // ---------- shared bits ----------

  function statCard(label, value, sub, cls) {
    return (
      '<div class="card stat ' + (cls || '') + '">' +
      '<div class="label">' + esc(label) + '</div>' +
      '<div class="value">' + esc(value) + '</div>' +
      '<div class="sub">' + sub + '</div>' +
      '</div>'
    );
  }

  function txRow(t) {
    var cat = HL.categoryById(t.category);
    var sign = t.kind === 'expense' ? '−' : '+';
    var cls = t.kind === 'expense' ? 'neg' : 'pos';
    return (
      '<tr>' +
      '<td>' + esc(t.date) + '</td>' +
      '<td>' + esc(t.desc) + '</td>' +
      '<td><span class="cat-chip">' + esc(cat.label) + '</span></td>' +
      '<td class="num ' + cls + '">' + sign + HL.fmt(t.amount) + '</td>' +
      '</tr>'
    );
  }

  function recentTransactions(month, count) {
    var rows = (state.transactions[month] || []).slice();
    rows.sort(function (a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); });
    return rows.slice(0, count);
  }

  // ---------- dashboard ----------

  function renderDashboard() {
    var month = state.month;
    var totals = HL.monthTotals(state, month);
    var plan = state.plans[month];
    var plannedTotal = totals.planned;
    var spentPct = totals.income ? Math.round((totals.spent / totals.income) * 100) : 0;

    var parts = HL.CATEGORIES.map(function (c) {
      return { label: c.label, value: totals.byCategory[c.id] || 0, color: c.color };
    }).filter(function (p) { return p.value > 0; });
    parts.sort(function (a, b) { return b.value - a.value; });

    var legend = parts.map(function (p) {
      return '<li><span class="dot" style="background:' + p.color + '"></span>' + esc(p.label) +
        '<span class="share">' + HL.pct(p.value, totals.spent) + '%</span>' +
        '<span class="amt">' + HL.fmt(p.value) + '</span></li>';
    }).join('');

    var bars = HL.CATEGORIES.map(function (c) {
      var spent = totals.byCategory[c.id] || 0;
      var planned = plan.budget[c.id] || 0;
      var over = spent > planned;
      return (
        '<div class="budget-row">' +
        '<div class="row-top"><span class="cat-name">' + esc(c.label) + '</span>' +
        '<span class="cat-nums"><strong>' + HL.fmt(spent) + '</strong> of ' + HL.fmt(planned) +
        (over ? ' <span class="over">over by ' + HL.fmt(spent - planned) + '</span>' : '') + '</span></div>' +
        HLCharts.budgetBar(spent, planned, c.color) +
        '</div>'
      );
    }).join('');

    var recent = recentTransactions(month, 6).map(txRow).join('');
    var goals = state.goals.map(function (g) {
      var p = HL.pct(g.saved, g.target);
      return (
        '<div class="budget-row">' +
        '<div class="row-top"><span class="cat-name">' + esc(g.name) + '</span>' +
        '<span class="cat-nums"><strong>' + HL.fmt(g.saved) + '</strong> of ' + HL.fmt(g.target) + ' · ' + p + '%</span></div>' +
        '<div class="progress"><div class="progress-fill" style="width:' + Math.min(100, p) + '%"></div></div>' +
        '</div>'
      );
    }).join('');

    viewEl.innerHTML =
      '<div class="page-head"><h1>Good to see you, Alvarez family</h1>' +
      '<p class="lede">Here is ' + esc(HL.monthLabel(month)) + ' at a glance: what came in, what went out, and what is left for the rest of the month. ' + esc(HL.FAMILY.members) + '.</p></div>' +
      '<div class="grid grid-4">' +
      statCard('Income', HL.fmt(totals.income), 'salaries and extras this month', 'good') +
      statCard('Spent', HL.fmt(totals.spent), spentPct + '% of income so far', totals.spent > totals.planned ? 'warn' : '') +
      statCard('Planned', HL.fmt(plannedTotal), 'budgeted across 9 categories') +
      statCard('Left to spend', HL.fmt(Math.max(0, totals.leftToSpend)), 'after the ' + HL.fmt(totals.savingsTarget) + ' savings target', totals.leftToSpend < 0 ? 'warn' : 'good') +
      '</div>' +
      '<div class="grid grid-2" style="margin-top:18px">' +
      '<section class="card"><h2>Where the money went</h2>' +
      '<div class="donut-wrap">' + HLCharts.donut(parts, { size: 210 }) +
      '<ul class="legend">' + legend + '</ul></div>' +
      '<p class="hint">Housing is the biggest slice, as usual — rent goes out on the 1st. Groceries are the largest day-to-day cost.</p></section>' +
      '<section class="card"><h2>Budget vs. actual</h2>' + bars + '</section>' +
      '</div>' +
      '<div class="grid grid-2" style="margin-top:18px">' +
      '<section class="card"><h2>Recent spending</h2>' +
      '<div class="tx-table-wrap"><table><thead><tr><th>Date</th><th>What</th><th>Category</th><th class="num">Amount</th></tr></thead><tbody>' + recent + '</tbody></table></div>' +
      '<p style="margin-top:12px"><a href="#/tracker">See every transaction →</a></p></section>' +
      '<section class="card"><h2>Savings goals</h2>' + goals +
      '<p style="margin-top:12px"><a href="#/goals">Open savings goals →</a></p></section>' +
      '</div>';
  }

  // ---------- planner ----------

  function renderPlanner() {
    var month = state.month;
    var plan = state.plans[month];
    var totals = HL.monthTotals(state, month);

    var incomeRows = plan.income.map(function (row) {
      return '<tr><td>' + esc(row.source) + '</td><td class="num pos">+' + HL.fmt(row.amount) + '</td></tr>';
    }).join('');

    var sliderMax = { housing: 3000, groceries: 1200, transport: 800, utilities: 600, kids: 800, health: 500, dining: 600, fun: 600, clothing: 500 };
    var rows = HL.CATEGORIES.map(function (c) {
      var planned = plan.budget[c.id] || 0;
      var spent = totals.byCategory[c.id] || 0;
      return (
        '<div class="plan-row" data-cat="' + c.id + '">' +
        '<span class="cat-name">' + esc(c.label) + '</span>' +
        '<input type="range" min="0" max="' + sliderMax[c.id] + '" step="10" value="' + planned + '" data-slider="' + c.id + '" aria-label="' + esc(c.label) + ' budget slider">' +
        '<input type="number" min="0" max="5000" step="10" value="' + planned + '" data-amount="' + c.id + '" aria-label="' + esc(c.label) + ' budget amount">' +
        '<span class="hint" style="grid-column:1 / -1">Spent so far: ' + HL.fmt(spent) + (spent > planned ? ' — <span class="over">over plan by ' + HL.fmt(spent - planned) + '</span>' : '') + '</span>' +
        '</div>'
      );
    }).join('');

    viewEl.innerHTML =
      '<div class="page-head"><h1>Monthly planner</h1>' +
      '<p class="lede">Set the plan for ' + esc(HL.monthLabel(month)) + ' before the month starts — or adjust it mid-month when life happens. Drag a slider or type an amount, then save.</p></div>' +
      '<div class="grid grid-2">' +
      '<section class="card"><h2>Income</h2>' +
      '<table><thead><tr><th>Source</th><th class="num">Amount</th></tr></thead><tbody>' + incomeRows + '</tbody></table>' +
      '<p class="hint" style="margin-top:10px">Income is set from the family’s pay. Extra income — overtime, refunds, sales — is added in the tracker and counts here automatically.</p>' +
      '<div class="field"><label for="savings-target">Monthly savings target</label>' +
      '<input type="number" id="savings-target" min="0" max="5000" step="10" value="' + plan.savingsTarget + '"></div>' +
      '<p class="hint">The target is moved to savings goals first, before the rest is spent.</p></section>' +
      '<section class="card"><h2>Category budgets</h2>' + rows +
      '<div class="plan-total" id="plan-total"></div>' +
      '<p class="form-ok" id="plan-saved" aria-live="polite"></p>' +
      '<button type="button" class="btn-primary" id="save-plan">Save this plan</button> ' +
      '<a class="btn btn-ghost" href="#/tracker" style="text-decoration:none">Track spending →</a>' +
      '</section></div>';

    var saveBtn = document.getElementById('save-plan');
    var savedMsg = document.getElementById('plan-saved');
    if (planSavedFlash) {
      savedMsg.textContent = planSavedFlash;
      planSavedFlash = '';
    }

    function readPlan() {
      var budget = {};
      HL.CATEGORIES.forEach(function (c) {
        var input = document.querySelector('[data-amount="' + c.id + '"]');
        var v = Math.max(0, Math.round(Number(input.value) || 0));
        budget[c.id] = v;
      });
      return budget;
    }

    function updateTotal() {
      var budget = readPlan();
      var total = 0;
      HL.CATEGORIES.forEach(function (c) { total += budget[c.id]; });
      var income = totals.income;
      var left = income - total - (Number(document.getElementById('savings-target').value) || 0);
      document.getElementById('plan-total').innerHTML =
        '<span>Planned spending: ' + HL.fmt(total) + ' of ' + HL.fmt(income) + ' income</span>' +
        '<span class="' + (left >= 0 ? 'ok' : 'bad') + '">' + (left >= 0 ? 'Buffer left: ' + HL.fmt(left) : 'Over income by ' + HL.fmt(-left)) + '</span>';
    }

    HL.CATEGORIES.forEach(function (c) {
      var slider = document.querySelector('[data-slider="' + c.id + '"]');
      var amount = document.querySelector('[data-amount="' + c.id + '"]');
      slider.addEventListener('input', function () { amount.value = slider.value; updateTotal(); });
      amount.addEventListener('input', function () {
        var v = Math.max(0, Math.min(5000, Math.round(Number(amount.value) || 0)));
        slider.value = v;
        updateTotal();
      });
    });
    document.getElementById('savings-target').addEventListener('input', updateTotal);
    updateTotal();

    saveBtn.addEventListener('click', function () {
      state.plans[month].budget = readPlan();
      var target = Math.max(0, Math.round(Number(document.getElementById('savings-target').value) || 0));
      state.plans[month].savingsTarget = target;
      HL.saveState(state);
      planSavedFlash = 'Plan saved for ' + HL.monthLabel(month) + '.';
      render();
    });
  }

  // ---------- tracker ----------

  function defaultDateFor(month) {
    var today = new Date();
    var iso = today.toISOString().slice(0, 10);
    if (iso.indexOf(month) === 0) return iso;
    return month + '-15';
  }

  function renderTracker() {
    var month = state.month;
    var rows = (state.transactions[month] || []).slice();
    rows.sort(function (a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); });

    var editing = null;
    if (editingId) {
      rows.forEach(function (t) { if (t.id === editingId) editing = t; });
    }

    var catOptions = HL.CATEGORIES.map(function (c) {
      return '<option value="' + c.id + '"' + (editing && editing.category === c.id ? ' selected' : '') + '>' + esc(c.label) + '</option>';
    }).join('');

    var filterOptions = '<option value="all">All categories</option>' + HL.CATEGORIES.map(function (c) {
      return '<option value="' + c.id + '"' + (trackerFilter.category === c.id ? ' selected' : '') + '>' + esc(c.label) + '</option>';
    }).join('');

    var filtered = rows.filter(function (t) {
      if (trackerFilter.category !== 'all' && t.category !== trackerFilter.category) return false;
      if (trackerFilter.kind !== 'all' && t.kind !== trackerFilter.kind) return false;
      if (trackerFilter.query && t.desc.toLowerCase().indexOf(trackerFilter.query.toLowerCase()) === -1) return false;
      return true;
    });

    var body = filtered.map(function (t) {
      var cat = HL.categoryById(t.category);
      var sign = t.kind === 'expense' ? '−' : '+';
      var cls = t.kind === 'expense' ? 'neg' : 'pos';
      return (
        '<tr>' +
        '<td>' + esc(t.date) + '</td>' +
        '<td>' + esc(t.desc) + '</td>' +
        '<td><span class="cat-chip">' + esc(cat.label) + '</span></td>' +
        '<td class="num ' + cls + '">' + sign + HL.fmt(t.amount) + '</td>' +
        '<td class="tx-actions"><button type="button" class="btn btn-ghost btn-small" data-edit="' + t.id + '">Edit</button>' +
        '<button type="button" class="btn btn-danger btn-small" data-delete="' + t.id + '">Delete</button></td>' +
        '</tr>'
      );
    }).join('');

    var spent = 0, earned = 0;
    filtered.forEach(function (t) { if (t.kind === 'expense') spent += t.amount; else earned += t.amount; });

    viewEl.innerHTML =
      '<div class="page-head"><h1>Expense tracker</h1>' +
      '<p class="lede">Every dollar in and out for ' + esc(HL.monthLabel(month)) + '. Add a transaction as it happens — totals and charts update straight away.</p></div>' +
      '<div class="grid grid-2">' +
      '<section class="card"><h2>' + (editing ? 'Edit transaction' : 'Add a transaction') + '</h2>' +
      '<form id="tx-form" novalidate>' +
      '<div class="form-row"><div class="field"><label for="tx-date">Date</label>' +
      '<input type="date" id="tx-date" value="' + (editing ? editing.date : defaultDateFor(month)) + '" required></div>' +
      '<div class="field"><label for="tx-kind">Type</label>' +
      '<select id="tx-kind"><option value="expense"' + (!editing || editing.kind === 'expense' ? ' selected' : '') + '>Expense</option>' +
      '<option value="income"' + (editing && editing.kind === 'income' ? ' selected' : '') + '>Income</option></select></div></div>' +
      '<div class="field"><label for="tx-desc">What was it?</label>' +
      '<input type="text" id="tx-desc" maxlength="120" placeholder="e.g. Weekly shop — GreenMart" value="' + (editing ? esc(editing.desc) : '') + '" required></div>' +
      '<div class="form-row"><div class="field"><label for="tx-cat">Category</label>' +
      '<select id="tx-cat">' + catOptions + '</select></div>' +
      '<div class="field"><label for="tx-amount">Amount ($)</label>' +
      '<input type="number" id="tx-amount" min="0.01" max="100000" step="0.01" placeholder="0.00" value="' + (editing ? editing.amount : '') + '" required></div></div>' +
      '<p class="form-error" id="tx-error" aria-live="polite"></p>' +
      '<button type="submit" class="btn-primary">' + (editing ? 'Save changes' : 'Add transaction') + '</button> ' +
      (editing ? '<button type="button" class="btn-ghost" id="tx-cancel">Cancel edit</button>' : '') +
      '</form></section>' +
      '<section class="card"><h2>Filter transactions</h2>' +
      '<div class="filter-bar">' +
      '<div class="field"><label for="f-cat">Category</label><select id="f-cat">' + filterOptions + '</select></div>' +
      '<div class="field"><label for="f-kind">Type</label><select id="f-kind">' +
      '<option value="all"' + (trackerFilter.kind === 'all' ? ' selected' : '') + '>All</option>' +
      '<option value="expense"' + (trackerFilter.kind === 'expense' ? ' selected' : '') + '>Expenses</option>' +
      '<option value="income"' + (trackerFilter.kind === 'income' ? ' selected' : '') + '>Income</option></select></div>' +
      '<div class="field"><label for="f-q">Search</label><input type="text" id="f-q" placeholder="e.g. GreenMart" value="' + esc(trackerFilter.query) + '"></div>' +
      '</div>' +
      '<p>Showing <strong>' + filtered.length + '</strong> of ' + rows.length + ' transactions · ' +
      'spent <strong class="neg">' + HL.fmt(spent) + '</strong> · income <strong class="pos">' + HL.fmt(earned) + '</strong></p>' +
      '<p class="hint">Tip: try the category filter — “Groceries” shows every food shop this month.</p>' +
      '</section></div>' +
      '<section class="card" style="margin-top:18px"><h2>All transactions — ' + esc(HL.monthLabel(month)) + '</h2>' +
      '<div class="tx-table-wrap"><table><thead><tr><th>Date</th><th>What</th><th>Category</th><th class="num">Amount</th><th></th></tr></thead>' +
      '<tbody>' + (body || '<tr><td colspan="5" class="empty">No transactions match these filters.</td></tr>') + '</tbody></table></div></section>';

    document.getElementById('tx-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var err = document.getElementById('tx-error');
      var date = document.getElementById('tx-date').value.trim();
      var desc = document.getElementById('tx-desc').value.trim();
      var cat = document.getElementById('tx-cat').value;
      var kind = document.getElementById('tx-kind').value;
      var amount = Number(document.getElementById('tx-amount').value);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { err.textContent = 'Please pick a valid date.'; return; }
      if (!desc) { err.textContent = 'Please say what the transaction was.'; return; }
      if (!(amount > 0) || amount > 100000) { err.textContent = 'Amount must be more than $0 and at most $100,000.'; return; }
      if (date.indexOf(month) !== 0) {
        err.textContent = 'That date is outside ' + HL.monthLabel(month) + ' — switch months first, or pick a date in this month.';
        return;
      }
      var list = state.transactions[month];
      if (editing) {
        editing.date = date; editing.desc = desc; editing.category = cat;
        editing.kind = kind; editing.amount = Math.round(amount * 100) / 100;
        editingId = null;
      } else {
        list.push({ id: 'u' + (state.nextId++), date: date, desc: desc, category: cat, kind: kind, amount: Math.round(amount * 100) / 100 });
      }
      HL.saveState(state);
      render();
    });

    var cancelBtn = document.getElementById('tx-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', function () { editingId = null; render(); });

    document.getElementById('f-cat').addEventListener('change', function (ev) { trackerFilter.category = ev.target.value; render(); });
    document.getElementById('f-kind').addEventListener('change', function (ev) { trackerFilter.kind = ev.target.value; render(); });
    document.getElementById('f-q').addEventListener('input', function (ev) { trackerFilter.query = ev.target.value; renderListOnly(); });

    viewEl.querySelectorAll('[data-edit]').forEach(function (btn) {
      btn.addEventListener('click', function () { editingId = btn.getAttribute('data-edit'); render(); });
    });
    viewEl.querySelectorAll('[data-delete]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-delete');
        var list = state.transactions[month];
        var found = null;
        list.forEach(function (t) { if (t.id === id) found = t; });
        if (found && window.confirm('Delete “' + found.desc + '” (' + HL.fmt(found.amount) + ')?')) {
          state.transactions[month] = list.filter(function (t) { return t.id !== id; });
          if (editingId === id) editingId = null;
          HL.saveState(state);
          render();
        }
      });
    });

    // Live search re-renders the table without losing the typed text.
    function renderListOnly() {
      var rowsNow = (state.transactions[month] || []).slice();
      rowsNow.sort(function (a, b) { return b.date.localeCompare(a.date) || b.id.localeCompare(a.id); });
      var f = rowsNow.filter(function (t) {
        if (trackerFilter.category !== 'all' && t.category !== trackerFilter.category) return false;
        if (trackerFilter.kind !== 'all' && t.kind !== trackerFilter.kind) return false;
        if (trackerFilter.query && t.desc.toLowerCase().indexOf(trackerFilter.query.toLowerCase()) === -1) return false;
        return true;
      });
      var tbody = viewEl.querySelector('section.card:last-of-type tbody');
      if (!tbody) return;
      tbody.innerHTML = f.map(function (t) {
        var cat = HL.categoryById(t.category);
        var sign = t.kind === 'expense' ? '−' : '+';
        var cls = t.kind === 'expense' ? 'neg' : 'pos';
        return '<tr><td>' + esc(t.date) + '</td><td>' + esc(t.desc) + '</td>' +
          '<td><span class="cat-chip">' + esc(cat.label) + '</span></td>' +
          '<td class="num ' + cls + '">' + sign + HL.fmt(t.amount) + '</td>' +
          '<td class="tx-actions"><button type="button" class="btn btn-ghost btn-small" data-edit="' + t.id + '">Edit</button>' +
          '<button type="button" class="btn btn-danger btn-small" data-delete="' + t.id + '">Delete</button></td></tr>';
      }).join('') || '<tr><td colspan="5" class="empty">No transactions match these filters.</td></tr>';
    }
  }

  // ---------- goals ----------

  function renderGoals() {
    var cards = state.goals.map(function (g) {
      var p = HL.pct(g.saved, g.target);
      var done = g.saved >= g.target;
      var monthsLeft = g.monthly > 0 ? Math.max(0, Math.ceil((g.target - g.saved) / g.monthly)) : null;
      return (
        '<section class="card"><div class="goal-head"><h2>' + esc(g.name) + '</h2>' +
        '<span class="target">target ' + HL.fmt(g.target) + '</span></div>' +
        '<p class="goal-note">' + esc(g.note) + '</p>' +
        '<div class="goal-amount">' + HL.fmt(g.saved) + ' <span style="font-size:1rem;color:var(--muted)">saved · ' + p + '%</span></div>' +
        '<div class="progress"><div class="progress-fill" style="width:' + Math.min(100, p) + '%;' + (done ? 'background:var(--green)' : '') + '"></div></div>' +
        '<div class="goal-meta"><span>' + HL.fmt(Math.max(0, g.target - g.saved)) + ' to go</span>' +
        '<span>' + (done ? 'Goal reached — well done!' : monthsLeft === null ? '' : 'about ' + monthsLeft + ' month' + (monthsLeft === 1 ? '' : 's') + ' at ' + HL.fmt(g.monthly) + '/month') + '</span></div>' +
        '<div class="goal-actions"><form data-add-funds="' + g.id + '">' +
        '<input type="number" min="1" max="100000" step="1" placeholder="$ amount" aria-label="Amount to add to ' + esc(g.name) + '" required>' +
        '<button type="submit" class="btn-amber btn-small">Add funds</button></form>' +
        '<button type="button" class="btn btn-danger btn-small" data-remove-goal="' + g.id + '">Remove goal</button></div>' +
        '</section>'
      );
    }).join('');

    var totalSaved = 0, totalTarget = 0;
    state.goals.forEach(function (g) { totalSaved += g.saved; totalTarget += g.target; });

    viewEl.innerHTML =
      '<div class="page-head"><h1>Savings goals</h1>' +
      '<p class="lede">What the family is saving for, and how close each goal is. Add money whenever there is some to spare — the progress bars move with it.</p></div>' +
      '<div class="grid grid-2">' +
      '<section class="card"><h2>All goals together</h2>' +
      '<div class="goal-amount">' + HL.fmt(totalSaved) + ' <span style="font-size:1rem;color:var(--muted)">of ' + HL.fmt(totalTarget) + ' · ' + HL.pct(totalSaved, totalTarget) + '%</span></div>' +
      '<div class="progress"><div class="progress-fill" style="width:' + Math.min(100, HL.pct(totalSaved, totalTarget)) + '%"></div></div>' +
      '<p class="hint" style="margin-top:10px">The family moves ' + HL.fmt(state.plans[state.month].savingsTarget) + ' a month into savings (see the planner), split across these goals.</p></section>' +
      '<section class="card"><h2>Start a new goal</h2>' +
      '<form id="goal-form" novalidate>' +
      '<div class="field"><label for="goal-name">What are you saving for?</label>' +
      '<input type="text" id="goal-name" maxlength="80" placeholder="e.g. New sofa" required></div>' +
      '<div class="form-row"><div class="field"><label for="goal-target">Target amount ($)</label>' +
      '<input type="number" id="goal-target" min="1" max="1000000" step="1" placeholder="1000" required></div>' +
      '<div class="field"><label for="goal-monthly">Per month ($)</label>' +
      '<input type="number" id="goal-monthly" min="0" max="10000" step="5" placeholder="100"></div></div>' +
      '<p class="form-error" id="goal-error" aria-live="polite"></p>' +
      '<button type="submit" class="btn-primary">Add goal</button></form></section>' +
      '</div>' +
      '<div class="grid grid-2" style="margin-top:18px">' + cards + '</div>';

    viewEl.querySelectorAll('[data-add-funds]').forEach(function (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var input = form.querySelector('input');
        var amount = Math.round(Number(input.value) || 0);
        if (!(amount > 0)) { input.focus(); return; }
        var id = form.getAttribute('data-add-funds');
        state.goals.forEach(function (g) { if (g.id === id) g.saved = Math.min(g.target, g.saved + amount); });
        HL.saveState(state);
        render();
      });
    });
    viewEl.querySelectorAll('[data-remove-goal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-remove-goal');
        var found = null;
        state.goals.forEach(function (g) { if (g.id === id) found = g; });
        if (found && window.confirm('Remove the goal “' + found.name + '”?')) {
          state.goals = state.goals.filter(function (g) { return g.id !== id; });
          HL.saveState(state);
          render();
        }
      });
    });
    document.getElementById('goal-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var err = document.getElementById('goal-error');
      var name = document.getElementById('goal-name').value.trim();
      var target = Math.round(Number(document.getElementById('goal-target').value) || 0);
      var monthly = Math.max(0, Math.round(Number(document.getElementById('goal-monthly').value) || 0));
      if (!name) { err.textContent = 'Please name the goal.'; return; }
      if (!(target > 0)) { err.textContent = 'The target must be more than $0.'; return; }
      state.goals.push({ id: 'g' + (state.nextId++), name: name, note: 'Added by the family.', target: target, saved: 0, monthly: monthly });
      HL.saveState(state);
      render();
    });
  }

  // ---------- reports ----------

  function renderReports() {
    var groups = HL.MONTHS.map(function (m) {
      var t = HL.monthTotals(state, m);
      return { label: HL.monthShort(m), income: t.income, spent: t.spent };
    });

    var month = state.month;
    var totals = HL.monthTotals(state, month);
    var plan = state.plans[month];

    var catRows = HL.CATEGORIES.map(function (c) {
      var spent = totals.byCategory[c.id] || 0;
      var planned = plan.budget[c.id] || 0;
      var diff = spent - planned;
      return '<tr><td>' + esc(c.label) + '</td><td class="num">' + HL.fmt(planned) + '</td>' +
        '<td class="num">' + HL.fmt(spent) + '</td>' +
        '<td class="num">' + HL.pct(spent, totals.spent) + '%</td>' +
        '<td class="num ' + (diff > 0 ? 'neg' : 'pos') + '">' + (diff > 0 ? '+' : '') + HL.fmt(diff) + '</td></tr>';
    }).join('');

    var allTx = [];
    HL.MONTHS.forEach(function (m) {
      (state.transactions[m] || []).forEach(function (t) { if (t.kind === 'expense') allTx.push(t); });
    });
    allTx.sort(function (a, b) { return b.amount - a.amount; });
    var biggest = allTx.slice(0, 5).map(function (t) {
      return '<tr><td>' + esc(t.date) + '</td><td>' + esc(t.desc) + '</td><td><span class="cat-chip">' + esc(HL.categoryById(t.category).label) + '</span></td><td class="num neg">' + HL.fmt(t.amount) + '</td></tr>';
    }).join('');

    var insights = [];
    HL.CATEGORIES.forEach(function (c) {
      var spent = totals.byCategory[c.id] || 0;
      var planned = plan.budget[c.id] || 0;
      if (spent > planned) {
        insights.push('<div class="insight"><strong>' + esc(c.label) + ' is over plan</strong> by ' + HL.fmt(spent - planned) + ' this month (' + HL.fmt(spent) + ' spent of ' + HL.fmt(planned) + ' planned). Worth a look before next month’s shop.</div>');
      }
    });
    var savingsRate = totals.income ? Math.round(((totals.income - totals.spent) / totals.income) * 100) : 0;
    insights.push('<div class="insight"><strong>Savings rate: ' + savingsRate + '%.</strong> Of ' + HL.fmt(totals.income) + ' coming in, ' + HL.fmt(totals.income - totals.spent) + ' is still unspent this month — comfortably above the ' + HL.fmt(totals.savingsTarget) + ' savings target.</div>');
    var topCat = HL.CATEGORIES.map(function (c) { return { c: c, v: totals.byCategory[c.id] || 0 }; })
      .sort(function (a, b) { return b.v - a.v; })[0];
    if (topCat && topCat.v > 0) {
      insights.push('<div class="insight"><strong>Biggest cost: ' + esc(topCat.c.label) + '.</strong> ' + HL.fmt(topCat.v) + ' — ' + HL.pct(topCat.v, totals.spent) + '% of everything spent this month. It is mostly fixed, so the flexible wins are in groceries and dining out.</div>');
    }

    viewEl.innerHTML =
      '<div class="page-head"><h1>Monthly reports</h1>' +
      '<p class="lede">Three months side by side, and the detail for ' + esc(HL.monthLabel(month)) + '. Switch months above to compare a different month.</p></div>' +
      '<div class="grid grid-2">' +
      '<section class="card chart-card"><h2>Income vs. spending</h2>' + HLCharts.monthlyBars(groups) +
      '<p class="hint">October: ' + HL.fmt(groups[0].income) + ' in, ' + HL.fmt(groups[0].spent) + ' out · November: ' + HL.fmt(groups[1].income) + ' in, ' + HL.fmt(groups[1].spent) + ' out · December so far: ' + HL.fmt(groups[2].income) + ' in, ' + HL.fmt(groups[2].spent) + ' out.</p></section>' +
      '<section class="card"><h2>What the numbers say</h2>' + insights.join('') + '</section>' +
      '</div>' +
      '<div class="grid grid-2" style="margin-top:18px">' +
      '<section class="card"><h2>Category breakdown — ' + esc(HL.monthLabel(month)) + '</h2>' +
      '<div class="tx-table-wrap"><table><thead><tr><th>Category</th><th class="num">Planned</th><th class="num">Spent</th><th class="num">Share</th><th class="num">Difference</th></tr></thead><tbody>' + catRows + '</tbody></table></div></section>' +
      '<section class="card"><h2>Biggest single expenses</h2>' +
      '<div class="tx-table-wrap"><table><thead><tr><th>Date</th><th>What</th><th>Category</th><th class="num">Amount</th></tr></thead><tbody>' + biggest + '</tbody></table></div>' +
      '<p class="hint" style="margin-top:10px">Rent is the largest single payment every month — everything else is day-to-day spending.</p></section>' +
      '</div>';
  }

  // ---------- render & wiring ----------

  function render() {
    var r = route();
    var valid = ['dashboard', 'planner', 'tracker', 'goals', 'reports'];
    if (valid.indexOf(r) === -1) r = 'dashboard';
    monthLabelEl.textContent = HL.monthLabel(state.month);
    document.getElementById('month-prev').disabled = monthIndex() <= 0;
    document.getElementById('month-next').disabled = monthIndex() >= HL.MONTHS.length - 1;
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === r);
    });
    if (r === 'planner') renderPlanner();
    else if (r === 'tracker') renderTracker();
    else if (r === 'goals') renderGoals();
    else if (r === 'reports') renderReports();
    else renderDashboard();
    window.scrollTo(0, 0);
  }

  document.getElementById('month-prev').addEventListener('click', function () {
    var i = monthIndex();
    if (i > 0) setMonth(HL.MONTHS[i - 1]);
  });
  document.getElementById('month-next').addEventListener('click', function () {
    var i = monthIndex();
    if (i < HL.MONTHS.length - 1) setMonth(HL.MONTHS[i + 1]);
  });
  document.getElementById('reset-data').addEventListener('click', function () {
    if (window.confirm('Reset everything back to the Alvarez family example figures? Your own changes will be lost.')) {
      state = HL.resetState();
      editingId = null;
      render();
    }
  });

  window.addEventListener('hashchange', render);
  render();
})();
