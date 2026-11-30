const mongoose = require('mongoose');

const budgetSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  year: { type: Number, required: true, min: 2000, max: 2100 },
  month: { type: Number, required: true, min: 1, max: 12 },
  category: {
    type: String,
    enum: ['food', 'transport', 'shopping', 'salary', 'entertainment', 'health', 'other'],
    required: true
  },
  limitAmount: { type: Number, required: true, min: 0.01, max: 1000000000 }
}, { timestamps: true });

budgetSchema.index({ user: 1, year: 1, month: 1, category: 1 }, { unique: true });
module.exports = mongoose.model('Budget', budgetSchema);
