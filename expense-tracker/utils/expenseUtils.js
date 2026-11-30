const TYPES = ['expense', 'income'];
const CATEGORIES = ['food', 'transport', 'shopping', 'salary', 'entertainment', 'health', 'other'];
const ALLOWED_FIELDS = new Set(['title', 'amount', 'type', 'category', 'date', 'note']);

function validateExpenseInput(input, { partial = false } = {}) {
  const errors = [];
  const values = {};

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { values, errors: ['A transaction object is required.'] };
  }

  const provided = Object.keys(input).filter((key) => ALLOWED_FIELDS.has(key));
  if (partial && provided.length === 0) {
    errors.push('Provide at least one transaction field to update.');
  }

  if (!partial || Object.prototype.hasOwnProperty.call(input, 'title')) {
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (!title) errors.push('Description is required.');
    else if (title.length > 100) errors.push('Description must be 100 characters or fewer.');
    else values.title = title;
  }

  if (!partial || Object.prototype.hasOwnProperty.call(input, 'amount')) {
    const amount = typeof input.amount === 'string' && input.amount.trim() !== ''
      ? Number(input.amount)
      : input.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      errors.push('Amount must be a positive number.');
    } else if (amount > 1000000000) {
      errors.push('Amount is too large.');
    } else if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-7) {
      errors.push('Amount can have no more than two decimal places.');
    } else {
      values.amount = Math.round(amount * 100) / 100;
    }
  }

  if (!partial || Object.prototype.hasOwnProperty.call(input, 'type')) {
    const type = input.type == null && !partial ? 'expense' : String(input.type).toLowerCase();
    if (!TYPES.includes(type)) errors.push('Type must be expense or income.');
    else values.type = type;
  }

  if (!partial || Object.prototype.hasOwnProperty.call(input, 'category')) {
    const category = input.category == null && !partial
      ? 'other'
      : String(input.category).trim().toLowerCase();
    if (!CATEGORIES.includes(category)) errors.push('Choose a valid category.');
    else values.category = category;
  }

  if (Object.prototype.hasOwnProperty.call(input, 'date')) {
    const date = new Date(input.date);
    if (Number.isNaN(date.getTime())) errors.push('Enter a valid date.');
    else values.date = date;
  } else if (!partial) {
    values.date = new Date();
  }

  if (!partial || Object.prototype.hasOwnProperty.call(input, 'note')) {
    const note = input.note == null ? '' : String(input.note).trim();
    if (note.length > 500) errors.push('Note must be 500 characters or fewer.');
    else values.note = note;
  }

  return { values, errors };
}

function summarizeExpenses(expenses) {
  let incomeCents = 0;
  let expenseCents = 0;
  const categoryCents = {};

  for (const item of expenses) {
    const amountCents = Math.round(Number(item.amount) * 100);
    if (item.type === 'income') {
      incomeCents += amountCents;
    } else if (item.type === 'expense') {
      expenseCents += amountCents;
      const category = CATEGORIES.includes(item.category) ? item.category : 'other';
      categoryCents[category] = (categoryCents[category] || 0) + amountCents;
    }
  }

  const toAmount = (cents) => cents / 100;
  return {
    totalIncome: toAmount(incomeCents),
    totalExpense: toAmount(expenseCents),
    balance: toAmount(incomeCents - expenseCents),
    byCategory: Object.fromEntries(
      Object.entries(categoryCents).map(([category, cents]) => [category, toAmount(cents)])
    )
  };
}

module.exports = { TYPES, CATEGORIES, validateExpenseInput, summarizeExpenses };
