const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const { validateExpenseInput, summarizeExpenses } = require('../utils/expenseUtils');

function sendError(res, error) {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: 'Please check the transaction details and try again.' });
  }
  console.error('Expense request failed:', error.message);
  return res.status(500).json({ message: 'Unable to complete the request right now.' });
}

const addExpense = async (req, res) => {
  const { values, errors } = validateExpenseInput(req.body);
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  try {
    const expense = await Expense.create({ ...values, user: req.user._id });
    return res.status(201).json(expense);
  } catch (error) {
    return sendError(res, error);
  }
};

const getExpenses = async (req, res) => {
  try {
    const expenses = await Expense.find({ user: req.user._id }).sort({ date: -1, createdAt: -1 }).lean();
    return res.json(expenses);
  } catch (error) {
    return sendError(res, error);
  }
};

const deleteExpense = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid transaction id.' });
  }

  try {
    const deleted = await Expense.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: 'Transaction not found.' });
    return res.json({ message: 'Transaction deleted.' });
  } catch (error) {
    return sendError(res, error);
  }
};

const getSummary = async (req, res) => {
  try {
    const expenses = await Expense.find({ user: req.user._id }).select('amount type category').lean();
    return res.json(summarizeExpenses(expenses));
  } catch (error) {
    return sendError(res, error);
  }
};

const updateExpense = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid transaction id.' });
  }

  const { values, errors } = validateExpenseInput(req.body, { partial: true });
  if (errors.length) return res.status(400).json({ message: errors[0], errors });

  try {
    const updated = await Expense.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: values },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Transaction not found.' });
    return res.json(updated);
  } catch (error) {
    return sendError(res, error);
  }
};

module.exports = { addExpense, getExpenses, deleteExpense, getSummary, updateExpense };
