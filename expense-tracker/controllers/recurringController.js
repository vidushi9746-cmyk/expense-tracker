const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const RecurringRule = require('../models/RecurringRule');
const { validateExpenseInput } = require('../utils/expenseUtils');

function nextMonthlyDate(date, dayOfMonth) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(dayOfMonth, lastDay), 12));
}

async function createOccurrence(expense) {
  try {
    await Expense.create(expense);
    return true;
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
}

async function materializeDueRules(userId) {
  const now = new Date();
  const rules = await RecurringRule.find({ user: userId, active: true, nextRunAt: { $lte: now } });
  for (const rule of rules) {
    let nextRunAt = new Date(rule.nextRunAt);
    let created = 0;
    while (nextRunAt <= now && created < 24) {
      await createOccurrence({
        user: userId,
        title: rule.title,
        amount: rule.amount,
        type: rule.type,
        category: rule.category,
        note: rule.note,
        date: nextRunAt,
        recurringRule: rule._id,
        recurringOccurrence: nextRunAt
      });
      nextRunAt = nextMonthlyDate(nextRunAt, rule.dayOfMonth);
      created += 1;
    }
    rule.nextRunAt = nextRunAt;
    await rule.save();
  }
}

async function listRecurring(req, res) {
  try {
    await materializeDueRules(req.user._id);
    const rules = await RecurringRule.find({ user: req.user._id, active: true }).sort({ createdAt: -1 }).lean();
    return res.json(rules);
  } catch (error) {
    console.error('Recurring transaction materialization failed:', error.message);
    return res.status(500).json({ message: 'Unable to load recurring transactions.' });
  }
}

async function createRecurring(req, res) {
  const { values, errors } = validateExpenseInput(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  try {
    const firstRun = values.date || new Date();
    const dayOfMonth = firstRun.getUTCDate();
    const rule = await RecurringRule.create({ ...values, user: req.user._id, dayOfMonth, nextRunAt: firstRun });
    await materializeDueRules(req.user._id);
    return res.status(201).json(rule);
  } catch (error) {
    console.error('Recurring transaction creation failed:', error.message);
    return res.status(error.name === 'ValidationError' ? 400 : 500).json({ message: 'Unable to create recurring transaction.' });
  }
}

async function deleteRecurring(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid recurring rule id.' });
  try {
    const deleted = await RecurringRule.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Recurring rule not found.' });
    return res.json({ message: 'Recurring rule deleted.' });
  } catch (error) {
    console.error('Recurring transaction deletion failed:', error.message);
    return res.status(500).json({ message: 'Unable to delete that recurring rule.' });
  }
}

module.exports = { listRecurring, createRecurring, deleteRecurring, nextMonthlyDate, createOccurrence };
