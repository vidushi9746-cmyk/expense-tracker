const test = require('node:test');
const assert = require('node:assert/strict');
const { validateExpenseInput, summarizeExpenses } = require('../utils/expenseUtils');

test('validates and normalizes a new expense while applying safe defaults', () => {
  const result = validateExpenseInput({ title: '  Groceries  ', amount: '24.5', date: '2026-11-30' });
  assert.deepEqual(result.errors, []);
  assert.equal(result.values.title, 'Groceries');
  assert.equal(result.values.amount, 24.5);
  assert.equal(result.values.type, 'expense');
  assert.equal(result.values.category, 'other');
  assert.ok(result.values.date instanceof Date);
});

test('rejects non-positive, excessive-precision, and invalid transaction values', () => {
  assert.match(validateExpenseInput({ title: 'Bad', amount: 0 }).errors[0], /positive/);
  assert.match(validateExpenseInput({ title: 'Bad', amount: 1.234 }).errors[0], /two decimal/);
  assert.match(validateExpenseInput({ title: 'Bad', amount: 3, type: 'transfer' }).errors.join(' '), /expense or income/);
});

test('partial updates allow only recognized transaction fields', () => {
  const result = validateExpenseInput({ amount: '9.99', user: 'attacker', role: 'admin' }, { partial: true });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.values, { amount: 9.99 });
  assert.match(validateExpenseInput({ user: 'attacker' }, { partial: true }).errors[0], /at least one/);
});

test('summaries use integer cents and exclude income from expense categories', () => {
  const summary = summarizeExpenses([
    { type: 'income', amount: 10.1, category: 'salary' },
    { type: 'expense', amount: 0.1, category: 'food' },
    { type: 'expense', amount: 0.2, category: 'food' },
    { type: 'expense', amount: 2.5, category: 'transport' }
  ]);
  assert.deepEqual(summary, {
    totalIncome: 10.1,
    totalExpense: 2.8,
    balance: 7.3,
    byCategory: { food: 0.3, transport: 2.5 }
  });
});
