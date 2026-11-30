const mongoose = require('mongoose');

const recurringRuleSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  amount: { type: Number, required: true, min: 0.01, max: 1000000000 },
  type: { type: String, enum: ['income', 'expense'], required: true },
  category: { type: String, enum: ['food', 'transport', 'shopping', 'salary', 'entertainment', 'health', 'other'], default: 'other' },
  note: { type: String, trim: true, maxlength: 500, default: '' },
  dayOfMonth: { type: Number, required: true, min: 1, max: 31 },
  nextRunAt: { type: Date, required: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('RecurringRule', recurringRuleSchema);
