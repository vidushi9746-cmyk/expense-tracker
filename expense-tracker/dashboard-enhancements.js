(() => {
  'use strict';

  const categories = ['food', 'transport', 'shopping', 'salary', 'entertainment', 'health', 'other'];
  const expenseCategories = categories.filter((category) => category !== 'salary');
  const storeKeys = {
    budgets: 'pennywise.localBudgets',
    recurring: 'pennywise.localRecurring',
    transactions: 'pennywise.localTransactions'
  };
  const currentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };
  const monthValue = (date) => String(date || '').slice(0, 7);
  const money = (value) => amountFormatter.format(Number(value) || 0);
  const safeArray = (key) => {
    try {
      const data = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  };
  const saveArray = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      throw new Error('Could not save in this browser. Check available storage and try again.');
    }
  };
  const id = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const currentPeriod = (value) => {
    const [year, month] = (value || currentMonth()).split('-').map(Number);
    return { year, month };
  };

  const style = document.createElement('style');
  style.textContent = `
    .period-controls{display:flex;align-items:end;gap:8px;flex-wrap:wrap}.period-controls label{display:grid;gap:4px;color:var(--muted);font-size:12px;font-weight:700}.period-controls input,.budget-form select,.budget-form input,.account-actions input{min-height:42px;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);font:inherit}.enhancement-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-bottom:20px}.enhancement-panel{min-width:0;padding:clamp(17px,3vw,24px);border:1px solid var(--line);border-radius:18px;background:#fff;box-shadow:0 5px 20px rgba(20,55,48,.035)}.enhancement-panel h2{margin:0 0 4px;font-size:18px;letter-spacing:-.03em}.enhancement-panel>p{margin:0 0 16px;color:var(--muted);font-size:13px}.chart-rows,.budget-rows,.recurring-rows{display:grid;gap:12px}.chart-row{display:grid;grid-template-columns:minmax(82px,1fr) 2fr auto;align-items:center;gap:10px;font-size:12px}.chart-label{overflow:hidden;color:#425755;text-overflow:ellipsis;white-space:nowrap;text-transform:capitalize}.chart-track,.budget-track{height:9px;overflow:hidden;border-radius:99px;background:#edf2ef}.chart-fill,.budget-fill{height:100%;border-radius:inherit;background:#54a387;transition:width .2s}.chart-fill.trend{background:#5687b2}.chart-value{color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}.budget-form{display:grid;grid-template-columns:1.2fr 1fr auto;gap:8px;margin:14px 0}.budget-row,.recurring-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;padding:11px 0;border-top:1px solid #edf1ee}.budget-row:first-child,.recurring-row:first-child{border-top:0}.budget-main{display:grid;gap:5px;min-width:0}.budget-title{font-size:13px;font-weight:700;text-transform:capitalize}.budget-sub{color:var(--muted);font-size:12px}.budget-fill.over{background:#bd5157}.budget-actions{display:flex;align-items:center;gap:7px}.budget-percent{font-size:12px;color:var(--muted)}.repeat-control{display:grid;gap:3px;color:var(--muted);font-size:11px;font-weight:700}.repeat-control select{min-height:42px;padding:7px 10px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);font:inherit;font-weight:500}.suggestion-note{display:block;min-height:18px;color:var(--muted);font-size:11px}.filters select#categoryFilter{width:135px}.export-controls{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.export-controls .button{min-height:36px;padding:7px 10px;font-size:12px}.account-actions{display:flex;align-items:end;gap:9px;flex-wrap:wrap}.account-actions label{display:grid;gap:4px;color:var(--muted);font-size:12px;font-weight:700}.account-actions input{min-width:min(280px,70vw)}.enhancement-empty{padding:12px 0;color:var(--muted);font-size:13px}.enhancement-status{min-height:18px;margin-top:8px;color:var(--muted);font-size:12px}.privacy-copy{max-width:72ch;color:var(--muted);font-size:13px}
    @media(max-width:760px){.enhancement-grid{grid-template-columns:1fr}.budget-form{grid-template-columns:1fr 1fr}.budget-form button{grid-column:1/-1}.chart-row{grid-template-columns:86px 1fr auto}}
    @media(max-width:520px){.period-controls{width:100%}.list-heading .export-controls{justify-content:flex-start}.filters{flex-wrap:wrap}.filters>*{flex:1}.filters select#categoryFilter{width:auto}.budget-form{grid-template-columns:1fr}.budget-form button{grid-column:auto}.account-actions{align-items:stretch;flex-direction:column}.account-actions input{width:100%}}
  `;
  document.head.append(style);

  const heading = document.querySelector('.heading');
  heading.insertAdjacentHTML('beforeend', `<div class="period-controls"><label for="monthFilter">Report month<input id="monthFilter" type="month" aria-label="Select report month"></label><button id="allMonthsButton" class="button secondary" type="button">All history</button></div>`);
  const monthFilter = document.getElementById('monthFilter');
  monthFilter.value = currentMonth();

  const summary = document.querySelector('.summary-grid');
  summary.insertAdjacentHTML('afterend', `
    <section class="enhancement-grid" aria-label="Spending insights">
      <article class="enhancement-panel"><h2>Spending by category</h2><p id="categoryChartCaption">Selected month</p><div id="categoryChart" class="chart-rows"></div></article>
      <article class="enhancement-panel"><h2>Monthly spending trend</h2><p>Expenses across the last six months</p><div id="trendChart" class="chart-rows"></div></article>
    </section>
    <section class="enhancement-grid" aria-label="Budgets and recurring transactions">
      <article class="enhancement-panel"><h2>Monthly category budgets</h2><p>Set a limit for a category in the selected report month.</p>
        <form id="budgetForm" class="budget-form">
          <select id="budgetCategory" aria-label="Budget category" required>${expenseCategories.map((category) => `<option value="${category}">${category[0].toUpperCase()}${category.slice(1)}</option>`).join('')}</select>
          <input id="budgetAmount" type="number" min="0.01" max="1000000000" step="0.01" inputmode="decimal" required placeholder="Limit in ₹" aria-label="Monthly budget limit">
          <button class="button" type="submit">Save budget</button>
        </form><div id="budgetRows" class="budget-rows"></div><p id="budgetStatus" class="enhancement-status" role="status"></p>
      </article>
      <article class="enhancement-panel"><h2>Recurring transactions</h2><p>Monthly rules create one transaction per due month. Manage or remove rules here.</p><div id="recurringRows" class="recurring-rows"></div><p id="recurringStatus" class="enhancement-status" role="status"></p></article>
    </section>
  `);

  const filters = document.querySelector('.filters');
  filters.insertAdjacentHTML('beforeend', `<select id="categoryFilter" aria-label="Filter transaction category"><option value="all">All categories</option>${categories.map((category) => `<option value="${category}">${category[0].toUpperCase()}${category.slice(1)}</option>`).join('')}</select>`);
  document.querySelector('.list-heading').insertAdjacentHTML('beforeend', `<div class="export-controls"><button id="exportCsvButton" class="button secondary" type="button">Export CSV</button><button id="backupButton" class="button secondary" type="button">Download backup</button></div>`);
  document.getElementById('category').parentElement.insertAdjacentHTML('beforeend', `<small id="categorySuggestion" class="suggestion-note" aria-live="polite"></small>`);
  document.querySelector('.footer').insertAdjacentHTML('beforebegin', `
    <section class="enhancement-panel" aria-labelledby="accountActionsHeading">
      <h2 id="accountActionsHeading">Your data and account</h2>
      <p class="privacy-copy">Download a JSON backup at any time. CSV export contains the transactions currently shown by your filters. Account deletion permanently removes your cloud transactions, budgets and recurring rules.</p>
      <div id="cloudDeleteActions" class="account-actions"><label for="deletePassword">Current password<input id="deletePassword" type="password" autocomplete="current-password" maxlength="72" placeholder="Required to delete account"></label><button id="deleteAccountButton" class="button danger" type="button">Delete account and data</button></div>
      <div id="localDeleteActions" class="account-actions" hidden><button id="clearDeviceButton" class="button danger" type="button">Clear all device-only data</button></div>
      <p id="accountStatus" class="enhancement-status" role="status" aria-live="polite"></p>
    </section>
  `);

  let budgets = [];
  let recurringRules = [];
  let manualCategory = false;
  const originalRenderSummary = renderSummary;
  const originalRenderTransactions = renderTransactions;
  const originalLoadTransactions = loadTransactions;
  const originalResetForm = resetForm;
  const originalBeginEdit = beginEdit;
  const baseLocalRequest = localRequest;

  function readStore(key) { return safeArray(key); }
  function normalizeLocalExpense(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('A transaction object is required.');
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    const rawAmount = typeof input.amount === 'string' && input.amount.trim() !== '' ? Number(input.amount) : input.amount;
    const type = input.type == null ? 'expense' : String(input.type).toLowerCase();
    const category = input.category == null ? 'other' : String(input.category).trim().toLowerCase();
    const note = input.note == null ? '' : String(input.note).trim();
    const date = input.date == null ? new Date() : new Date(input.date);
    if (!title || title.length > 100) throw new Error('Description is required and must be 100 characters or fewer.');
    if (typeof rawAmount !== 'number' || !Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1000000000) throw new Error('Amount must be a positive number no greater than 1,000,000,000.');
    if (Math.abs(rawAmount * 100 - Math.round(rawAmount * 100)) > 1e-7) throw new Error('Amount can have no more than two decimal places.');
    if (!['expense', 'income'].includes(type)) throw new Error('Type must be expense or income.');
    if (!categories.includes(category)) throw new Error('Choose a valid category.');
    if (note.length > 500) throw new Error('Note must be 500 characters or fewer.');
    if (Number.isNaN(date.getTime())) throw new Error('Enter a valid date.');
    return { title, amount: Math.round(rawAmount * 100) / 100, type, category, note, date: date.toISOString() };
  }
  function normalizeLocalBudget(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('A budget object is required.');
    const year = Number(input.year);
    const month = Number(input.month);
    const category = typeof input.category === 'string' ? input.category.trim().toLowerCase() : '';
    const rawAmount = typeof input.limitAmount === 'string' && input.limitAmount.trim() !== '' ? Number(input.limitAmount) : input.limitAmount;
    if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) throw new Error('A valid year and month are required.');
    if (!categories.includes(category)) throw new Error('Choose a valid budget category.');
    if (typeof rawAmount !== 'number' || !Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1000000000) throw new Error('Budget must be a positive amount.');
    if (Math.abs(rawAmount * 100 - Math.round(rawAmount * 100)) > 1e-7) throw new Error('Budget can have no more than two decimal places.');
    return { year, month, category, limitAmount: Math.round(rawAmount * 100) / 100 };
  }
  function monthDate(date) { return new Date(`${monthValue(date)}-01T12:00:00Z`); }
  function nextMonth(date, day) {
    const d = new Date(date);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(day, last), 12));
  }
  function materializeLocalRules() {
    const rules = readStore(storeKeys.recurring);
    const saved = readStore(storeKeys.transactions);
    const now = new Date();
    let changedRules = false;
    let changedTransactions = false;
    for (const rule of rules) {
      if (rule.active === false) continue;
      let next = new Date(rule.nextRunAt);
      let steps = 0;
      while (!Number.isNaN(next.getTime()) && next <= now && steps < 24) {
        const occurrence = next.toISOString();
        const exists = saved.some((item) => item.recurringRule === rule._id && item.recurringOccurrence === occurrence);
        if (!exists) {
          saved.push({ _id: id(), title: rule.title, amount: Number(rule.amount), type: rule.type, category: rule.category, note: rule.note || '', date: occurrence, recurringRule: rule._id, recurringOccurrence: occurrence, createdAt: new Date().toISOString() });
          changedTransactions = true;
        }
        next = nextMonth(next, Number(rule.dayOfMonth) || next.getUTCDate());
        steps += 1;
        changedRules = true;
      }
      if (changedRules) rule.nextRunAt = next.toISOString();
    }
    if (changedRules) saveArray(storeKeys.recurring, rules);
    if (changedTransactions) saveArray(storeKeys.transactions, saved);
    return rules;
  }
  function localEnhancementRequest(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    if (path.startsWith('/budgets')) {
      const [pathname, queryString = ''] = path.split('?');
      let saved = readStore(storeKeys.budgets);
      if (pathname === '/budgets' && method === 'GET') {
        const query = new URLSearchParams(queryString);
        if (query.get('all') === 'true') return saved;
        const year = Number(query.get('year'));
        const month = Number(query.get('month'));
        return saved.filter((item) => Number(item.year) === year && Number(item.month) === month);
      }
      if (pathname === '/budgets' && method === 'PUT') {
        const body = normalizeLocalBudget(JSON.parse(options.body || '{}'));
        const index = saved.findIndex((item) => Number(item.year) === Number(body.year) && Number(item.month) === Number(body.month) && item.category === body.category);
        const budget = { ...(index >= 0 ? saved[index] : {}), ...body, _id: index >= 0 ? saved[index]._id : id(), limitAmount: Number(body.limitAmount) };
        if (index >= 0) saved[index] = budget; else saved.push(budget);
        saveArray(storeKeys.budgets, saved);
        return budget;
      }
      const match = pathname.match(/^\/budgets\/([^/]+)$/);
      if (match && method === 'DELETE') {
        const key = decodeURIComponent(match[1]);
        const next = saved.filter((item) => item._id !== key);
        if (next.length === saved.length) throw new Error('Budget not found.');
        saveArray(storeKeys.budgets, next);
        return { message: 'Budget deleted.' };
      }
    }
    if (path.startsWith('/recurring')) {
      const match = path.match(/^\/recurring\/([^/?]+)$/);
      if (path === '/recurring' && method === 'GET') return materializeLocalRules();
      if (path === '/recurring' && method === 'POST') {
        const body = normalizeLocalExpense(JSON.parse(options.body || '{}'));
        const start = new Date(body.date);
        const rule = { _id: id(), ...body, dayOfMonth: start.getUTCDate(), nextRunAt: start.toISOString(), active: true, createdAt: new Date().toISOString() };
        const rules = readStore(storeKeys.recurring);
        rules.unshift(rule);
        saveArray(storeKeys.recurring, rules);
        materializeLocalRules();
        return rule;
      }
      if (match && method === 'DELETE') {
        const key = decodeURIComponent(match[1]);
        const rules = readStore(storeKeys.recurring);
        const next = rules.filter((rule) => rule._id !== key);
        if (next.length === rules.length) throw new Error('Recurring rule not found.');
        saveArray(storeKeys.recurring, next);
        return { message: 'Recurring rule deleted.' };
      }
    }
    const expenseMatch = path.match(/^\/expenses(?:\/([^/]+))?$/);
    if ((path === '/expenses' && method === 'POST') || (expenseMatch?.[1] && method === 'PUT')) {
      const body = normalizeLocalExpense(JSON.parse(options.body || '{}'));
      return baseLocalRequest(path, { ...options, body: JSON.stringify(body) });
    }
    return baseLocalRequest(path, options);
  }
  localRequest = localEnhancementRequest;

  function reportMonthTransactions() {
    const month = monthFilter.value;
    return transactions.filter((item) => !month || monthValue(item.date) === month);
  }
  function filteredTransactions() {
    const month = monthFilter.value;
    const query = document.getElementById('searchInput').value.trim().toLowerCase();
    const type = document.getElementById('typeFilter').value;
    const category = document.getElementById('categoryFilter').value;
    return transactions.filter((item) => {
      if (month && monthValue(item.date) !== month) return false;
      if (type !== 'all' && item.type !== type) return false;
      if (category !== 'all' && item.category !== category) return false;
      return `${item.title || ''} ${item.category || ''} ${item.note || ''}`.toLowerCase().includes(query);
    });
  }
  function renderBars(container, entries, colorClass = '') {
    container.replaceChildren();
    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'enhancement-empty';
      empty.textContent = 'No expense data for this period yet.';
      container.append(empty);
      return;
    }
    const max = Math.max(...entries.map((entry) => entry.amount), 1);
    for (const entry of entries) {
      const row = document.createElement('div');
      row.className = 'chart-row';
      const label = document.createElement('span');
      label.className = 'chart-label';
      label.textContent = entry.label;
      const track = document.createElement('span');
      track.className = 'chart-track';
      const fill = document.createElement('span');
      fill.className = `chart-fill ${colorClass}`.trim();
      fill.style.width = `${Math.max(2, (entry.amount / max) * 100)}%`;
      track.append(fill);
      const value = document.createElement('span');
      value.className = 'chart-value';
      value.textContent = money(entry.amount);
      row.append(label, track, value);
      container.append(row);
    }
  }
  function renderCharts() {
    const monthItems = reportMonthTransactions().filter((item) => item.type === 'expense');
    const categoryTotals = new Map();
    for (const item of monthItems) categoryTotals.set(item.category || 'other', (categoryTotals.get(item.category || 'other') || 0) + Number(item.amount || 0));
    const categoriesSorted = [...categoryTotals.entries()].map(([label, amount]) => ({ label, amount })).sort((a, b) => b.amount - a.amount);
    const chartMonth = monthFilter.value || 'all time';
    document.getElementById('categoryChartCaption').textContent = `Expenses · ${chartMonth}`;
    renderBars(document.getElementById('categoryChart'), categoriesSorted);
    const anchor = monthDate(monthFilter.value || currentMonth());
    const trend = [];
    for (let i = 5; i >= 0; i -= 1) {
      const date = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - i, 1, 12));
      const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      const total = transactions.filter((item) => item.type === 'expense' && monthValue(item.date) === key).reduce((sum, item) => sum + Number(item.amount || 0), 0);
      trend.push({ label: new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(date), amount: total });
    }
    renderBars(document.getElementById('trendChart'), trend, 'trend');
  }
  function renderBudgets() {
    const root = document.getElementById('budgetRows');
    root.replaceChildren();
    if (!monthFilter.value) {
      root.innerHTML = '<div class="enhancement-empty">Select a report month to view or set budgets.</div>';
      return;
    }
    const { year, month } = currentPeriod(monthFilter.value);
    const monthBudgets = budgets.filter((item) => Number(item.year) === year && Number(item.month) === month);
    if (!monthBudgets.length) {
      root.innerHTML = '<div class="enhancement-empty">No budgets set for this month.</div>';
      return;
    }
    for (const budget of monthBudgets) {
      const spent = transactions.filter((item) => item.type === 'expense' && monthValue(item.date) === monthFilter.value && item.category === budget.category).reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const limit = Number(budget.limitAmount || 0);
      const percent = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
      const row = document.createElement('div');
      row.className = 'budget-row';
      const main = document.createElement('div');
      main.className = 'budget-main';
      const title = document.createElement('span');
      title.className = 'budget-title';
      title.textContent = budget.category;
      const sub = document.createElement('span');
      sub.className = 'budget-sub';
      sub.textContent = `${money(spent)} spent of ${money(limit)}`;
      const track = document.createElement('span');
      track.className = 'budget-track';
      const fill = document.createElement('span');
      fill.className = `budget-fill ${spent > limit ? 'over' : ''}`;
      fill.style.width = `${percent}%`;
      track.append(fill);
      main.append(title, sub, track);
      const actions = document.createElement('div');
      actions.className = 'budget-actions';
      const pct = document.createElement('span');
      pct.className = 'budget-percent';
      pct.textContent = `${Math.round(limit > 0 ? (spent / limit) * 100 : 0)}%`;
      const del = document.createElement('button');
      del.className = 'button ghost danger';
      del.type = 'button';
      del.textContent = 'Remove';
      del.setAttribute('aria-label', `Remove ${budget.category} budget`);
      del.addEventListener('click', async () => {
        try {
          await apiRequest(`/budgets/${encodeURIComponent(budget._id)}`, { method: 'DELETE' });
          budgets = budgets.filter((item) => item._id !== budget._id);
          renderBudgets();
          setMessage(document.getElementById('budgetStatus'), 'Budget removed.');
        } catch (error) { setMessage(document.getElementById('budgetStatus'), error.message, 'error'); }
      });
      actions.append(pct, del);
      row.append(main, actions);
      root.append(row);
    }
  }
  function renderRecurring() {
    const root = document.getElementById('recurringRows');
    root.replaceChildren();
    if (!recurringRules.length) {
      root.innerHTML = '<div class="enhancement-empty">No active monthly rules yet. Choose “Monthly” when adding a transaction.</div>';
      return;
    }
    for (const rule of recurringRules) {
      const row = document.createElement('div');
      row.className = 'recurring-row';
      const main = document.createElement('div');
      main.className = 'budget-main';
      const title = document.createElement('span');
      title.className = 'budget-title';
      title.textContent = rule.title;
      const date = new Date(rule.nextRunAt);
      const sub = document.createElement('span');
      sub.className = 'budget-sub';
      sub.textContent = `${money(rule.amount)} · ${(rule.category || 'other')} · next ${Number.isNaN(date.getTime()) ? 'scheduled' : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)}`;
      main.append(title, sub);
      const del = document.createElement('button');
      del.className = 'button ghost danger';
      del.type = 'button';
      del.textContent = 'Remove';
      del.addEventListener('click', async () => {
        try {
          await apiRequest(`/recurring/${encodeURIComponent(rule._id)}`, { method: 'DELETE' });
          recurringRules = recurringRules.filter((item) => item._id !== rule._id);
          renderRecurring();
          setMessage(document.getElementById('recurringStatus'), 'Recurring rule removed. Existing transactions remain.');
        } catch (error) { setMessage(document.getElementById('recurringStatus'), error.message, 'error'); }
      });
      row.append(main, del);
      root.append(row);
    }
  }
  async function refreshExtras() {
    const selected = monthFilter.value || currentMonth();
    const { year, month } = currentPeriod(selected);
    const results = await Promise.allSettled([
      apiRequest(`/budgets?year=${year}&month=${month}`),
      apiRequest('/recurring')
    ]);
    budgets = results[0].status === 'fulfilled' && Array.isArray(results[0].value) ? results[0].value : [];
    recurringRules = results[1].status === 'fulfilled' && Array.isArray(results[1].value) ? results[1].value : [];
    if (results[0].status === 'rejected') setMessage(document.getElementById('budgetStatus'), results[0].reason.message, 'error');
    if (results[1].status === 'rejected') setMessage(document.getElementById('recurringStatus'), results[1].reason.message, 'error');
    renderBudgets();
    renderRecurring();
  }

  function renderSummaryEnhanced() {
    const items = reportMonthTransactions();
    let income = 0;
    let expense = 0;
    for (const item of items) {
      const cents = Math.round(Number(item.amount) * 100);
      if (item.type === 'income') income += cents; else expense += cents;
    }
    document.getElementById('totalIncome').textContent = amountFormatter.format(income / 100);
    document.getElementById('totalExpense').textContent = amountFormatter.format(expense / 100);
    document.getElementById('balance').textContent = amountFormatter.format((income - expense) / 100);
    document.querySelectorAll('.summary-label').forEach((label, index) => {
      const names = ['Income', 'Expenses', 'Balance'];
      label.textContent = `${names[index]} · ${monthFilter.value || 'all history'}`;
    });
    renderCharts();
    renderBudgets();
  }
  function renderTransactionsEnhanced() {
    const all = transactions;
    const visible = filteredTransactions();
    transactions = visible;
    originalRenderTransactions();
    transactions = all;
    const count = document.getElementById('transactionCount');
    count.textContent = `${visible.length} shown · ${all.length} total transaction${all.length === 1 ? '' : 's'}`;
    const renderedRows = [...document.querySelectorAll('#transactionRows tr')];
    visible.forEach((item, index) => {
      const wrap = renderedRows[index]?.lastElementChild?.firstElementChild;
      if (!wrap) return;
      const duplicate = document.createElement('button');
      duplicate.type = 'button';
      duplicate.className = 'button ghost';
      duplicate.textContent = 'Duplicate';
      duplicate.setAttribute('aria-label', `Duplicate ${item.title || 'transaction'}`);
      duplicate.addEventListener('click', () => {
        editingId = null;
        document.getElementById('title').value = item.title || '';
        document.getElementById('amount').value = Number(item.amount).toFixed(2);
        document.getElementById('type').value = item.type || 'expense';
        document.getElementById('category').value = item.category || 'other';
        document.getElementById('date').value = todayLocal();
        document.getElementById('note').value = item.note || '';
        document.getElementById('repeatSelect').value = 'none';
        document.getElementById('formHeading').textContent = 'Duplicate transaction';
        document.getElementById('saveButton').textContent = 'Add transaction';
        document.getElementById('cancelEditButton').hidden = false;
        manualCategory = true;
        setMessage(formMessage, 'A copy is ready. Adjust the details, then add it as a new transaction.');
        document.getElementById('formHeading').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      wrap.insertBefore(duplicate, wrap.lastElementChild);
    });
  }
  renderSummary = renderSummaryEnhanced;
  renderTransactions = renderTransactionsEnhanced;
  beginEdit = function enhancedBeginEdit(item) {
    originalBeginEdit(item);
    document.getElementById('repeatSelect').value = 'none';
    manualCategory = true;
  };
  resetForm = function enhancedResetForm() {
    originalResetForm();
    manualCategory = false;
    document.getElementById('repeatSelect').value = 'none';
    document.getElementById('categorySuggestion').textContent = '';
  };
  loadTransactions = async function enhancedLoadTransactions() {
    await refreshExtras();
    await originalLoadTransactions();
  };

  document.getElementById('searchInput').addEventListener('input', renderTransactions);
  document.getElementById('typeFilter').addEventListener('change', renderTransactions);
  document.getElementById('categoryFilter').addEventListener('change', renderTransactions);
  monthFilter.addEventListener('change', async () => {
    renderSummary();
    renderTransactions();
    await refreshExtras();
  });
  document.getElementById('allMonthsButton').addEventListener('click', () => {
    monthFilter.value = '';
    monthFilter.dispatchEvent(new Event('change'));
  });
  document.getElementById('category').addEventListener('change', () => { manualCategory = true; });
  const suggestionMap = {
    food: ['grocery', 'groceries', 'lunch', 'coffee', 'restaurant', 'food', 'cafe', 'swiggy', 'zomato'],
    transport: ['uber', 'taxi', 'bus', 'metro', 'fuel', 'petrol', 'train', 'parking'],
    shopping: ['amazon', 'shopping', 'clothes', 'fashion', 'shoes'],
    entertainment: ['movie', 'cinema', 'netflix', 'concert', 'game', 'spotify'],
    health: ['medicine', 'doctor', 'pharmacy', 'hospital', 'clinic'],
    salary: ['salary', 'payroll', 'bonus']
  };
  document.getElementById('title').addEventListener('input', (event) => {
    if (manualCategory) return;
    const text = event.target.value.toLowerCase();
    const suggestion = Object.entries(suggestionMap).find(([, words]) => words.some((word) => text.includes(word)));
    if (!suggestion) {
      document.getElementById('categorySuggestion').textContent = '';
      return;
    }
    const category = suggestion[0];
    document.getElementById('category').value = category;
    document.getElementById('categorySuggestion').textContent = `Suggested category: ${category}`;
  });

  document.getElementById('budgetForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const targetMonth = monthFilter.value || currentMonth();
    const { year, month } = currentPeriod(targetMonth);
    const category = document.getElementById('budgetCategory').value;
    const amount = Number(document.getElementById('budgetAmount').value);
    if (!Number.isFinite(amount) || amount <= 0) return;
    try {
      const budget = await apiRequest('/budgets', { method: 'PUT', body: JSON.stringify({ year, month, category, limitAmount: amount }) });
      const index = budgets.findIndex((item) => item._id === budget._id || (item.category === category && Number(item.year) === year && Number(item.month) === month));
      if (index >= 0) budgets[index] = budget; else budgets.push(budget);
      document.getElementById('budgetAmount').value = '';
      renderBudgets();
      setMessage(document.getElementById('budgetStatus'), 'Budget saved.', 'success');
    } catch (error) { setMessage(document.getElementById('budgetStatus'), error.message, 'error'); }
  });

  function downloadBlob(filename, contents, type) {
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function csvEscape(value) { return `"${String(value ?? '').replace(/"/g, '""')}"`; }
  document.getElementById('exportCsvButton').addEventListener('click', () => {
    const columns = ['date', 'title', 'type', 'category', 'amount', 'note'];
    const lines = [columns.join(','), ...filteredTransactions().map((item) => columns.map((key) => csvEscape(key === 'date' ? String(item[key] || '').slice(0, 10) : item[key])).join(','))];
    downloadBlob(`pennywise-transactions-${monthFilter.value || 'all'}.csv`, `\uFEFF${lines.join('\r\n')}`, 'text/csv;charset=utf-8');
  });
  document.getElementById('backupButton').addEventListener('click', async () => {
    const button = document.getElementById('backupButton');
    button.disabled = true;
    setMessage(document.getElementById('accountStatus'), 'Preparing your backup…');
    try {
      const allRules = await apiRequest('/recurring');
      const [allTransactions, allBudgets] = await Promise.all([
        apiRequest('/expenses'),
        apiRequest('/budgets?all=true')
      ]);
      const profile = localMode ? { user: { mode: 'device-only' } } : await apiRequest('/auth/me');
      const backup = { format: 'pennywise-backup', version: 1, createdAt: new Date().toISOString(), account: profile.user, transactions: allTransactions, budgets: allBudgets, recurringRules: allRules };
      downloadBlob(`pennywise-backup-${currentMonth()}.json`, JSON.stringify(backup, null, 2), 'application/json;charset=utf-8');
      setMessage(document.getElementById('accountStatus'), 'JSON backup downloaded.', 'success');
    } catch (error) { setMessage(document.getElementById('accountStatus'), error.message, 'error'); }
    finally { button.disabled = false; }
  });

  if (localMode) {
    document.getElementById('cloudDeleteActions').hidden = true;
    document.getElementById('localDeleteActions').hidden = false;
    document.getElementById('deleteAccountButton').disabled = true;
  }
  document.getElementById('deleteAccountButton').addEventListener('click', async () => {
    const password = document.getElementById('deletePassword').value;
    if (!password) {
      setMessage(document.getElementById('accountStatus'), 'Enter your current password first.', 'error');
      return;
    }
    if (!window.confirm('Permanently delete your account, transactions, budgets and recurring rules? This cannot be undone.')) return;
    const button = document.getElementById('deleteAccountButton');
    button.disabled = true;
    try {
      await apiRequest('/auth/me', { method: 'DELETE', body: JSON.stringify({ currentPassword: password }) });
      localStorage.removeItem('token');
      localStorage.removeItem('pennywise.mode');
      setMessage(document.getElementById('accountStatus'), 'Account deleted.');
      window.location.replace('index.html');
    } catch (error) {
      setMessage(document.getElementById('accountStatus'), error.message, 'error');
      button.disabled = false;
    }
  });
  document.getElementById('clearDeviceButton').addEventListener('click', () => {
    if (!window.confirm('Clear all device-only transactions, budgets and recurring rules from this browser? This cannot be undone.')) return;
    for (const key of Object.values(storeKeys)) localStorage.removeItem(key);
    transactions = [];
    budgets = [];
    recurringRules = [];
    renderSummary();
    renderTransactions();
    renderBudgets();
    renderRecurring();
    setMessage(document.getElementById('accountStatus'), 'Device-only data cleared.', 'success');
  });

  document.getElementById('repeatSelect').addEventListener('change', (event) => {
    if (editingId && event.target.value === 'monthly') event.target.value = 'none';
  });
  document.getElementById('cancelEditButton').addEventListener('click', () => { manualCategory = false; });

  (async () => {
    await refreshExtras();
    await originalLoadTransactions();
    renderSummary();
    renderTransactions();
  })();
})();
