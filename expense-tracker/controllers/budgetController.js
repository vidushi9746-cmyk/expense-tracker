const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const { validateBudgetInput } = require('../utils/budgetUtils');

function validatePeriod(yearValue, monthValue) {
  const year = Number(yearValue);
  const month = Number(monthValue);
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) return null;
  return { year, month };
}

async function getBudgets(req, res) {
  if (req.query.all === 'true') {
    try {
      const budgets = await Budget.find({ user: req.user._id }).sort({ year: -1, month: -1, category: 1 }).lean();
      return res.json(budgets);
    } catch (error) {
      console.error('Budget export failed:', error.message);
      return res.status(500).json({ message: 'Unable to load budgets right now.' });
    }
  }
  const period = validatePeriod(req.query.year, req.query.month);
  if (!period) return res.status(400).json({ message: 'A valid year and month are required.' });
  try {
    const budgets = await Budget.find({ user: req.user._id, ...period }).sort({ category: 1 }).lean();
    return res.json(budgets);
  } catch (error) {
    console.error('Budget list failed:', error.message);
    return res.status(500).json({ message: 'Unable to load budgets right now.' });
  }
}

async function saveBudget(req, res) {
  const { values, errors } = validateBudgetInput(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  try {
    const budget = await Budget.findOneAndUpdate(
      { user: req.user._id, year: values.year, month: values.month, category: values.category },
      { $set: { limitAmount: values.limitAmount } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return res.json(budget);
  } catch (error) {
    console.error('Budget save failed:', error.message);
    return res.status(error.name === 'ValidationError' ? 400 : 500).json({ message: 'Unable to save that budget.' });
  }
}

async function deleteBudget(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid budget id.' });
  try {
    const deleted = await Budget.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Budget not found.' });
    return res.json({ message: 'Budget deleted.' });
  } catch (error) {
    console.error('Budget delete failed:', error.message);
    return res.status(500).json({ message: 'Unable to delete that budget.' });
  }
}

module.exports = { getBudgets, saveBudget, deleteBudget };
