const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  amount: {
    type: Number,
    required: true,
    min: 0.01,
    max: 1000000000
  },
  type: {
    type: String,
    enum: ['income', 'expense'],
    required: true,
    default: 'expense'
  },
  category: {
    type: String,
    enum: ['food', 'transport', 'shopping', 'salary', 'entertainment', 'health', 'other'],
    default: 'other',
    set: (value) => typeof value === 'string' ? value.trim().toLowerCase() : value
  },
  date: {
    type: Date,
    default: Date.now
  },
  note: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ''
  },
  recurringRule: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RecurringRule'
  },
  recurringOccurrence: {
    type: Date
  }
}, {
  timestamps: true
});

expenseSchema.index(
  { user: 1, recurringRule: 1, recurringOccurrence: 1 },
  { unique: true, partialFilterExpression: { recurringRule: { $exists: true } } }
);

module.exports = mongoose.model('Expense', expenseSchema);
