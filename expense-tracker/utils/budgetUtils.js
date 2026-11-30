const CATEGORIES = ['food', 'transport', 'shopping', 'salary', 'entertainment', 'health', 'other'];

function validateBudgetInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { values: {}, errors: ['A budget object is required.'] };
  const year = Number(input.year);
  const month = Number(input.month);
  const category = typeof input.category === 'string' ? input.category.trim().toLowerCase() : '';
  const limitAmount = typeof input.limitAmount === 'string' && input.limitAmount.trim() !== '' ? Number(input.limitAmount) : input.limitAmount;
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) errors.push('A valid year and month are required.');
  if (!CATEGORIES.includes(category)) errors.push('Choose a valid budget category.');
  if (typeof limitAmount !== 'number' || !Number.isFinite(limitAmount) || limitAmount <= 0 || limitAmount > 1000000000) errors.push('Budget must be a positive amount.');
  else if (Math.abs(limitAmount * 100 - Math.round(limitAmount * 100)) > 1e-7) errors.push('Budget can have no more than two decimal places.');
  return {
    values: errors.length ? {} : { year, month, category, limitAmount: Math.round(limitAmount * 100) / 100 },
    errors
  };
}

module.exports = { CATEGORIES, validateBudgetInput };
