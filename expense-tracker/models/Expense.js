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
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Expense', expenseSchema);
