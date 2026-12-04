import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

const snapshotSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    income: { type: Number, default: 0 },
    expenses: { type: Number, default: 0 },
    savings: { type: Number, default: 0 },
    recurringExpenses: { type: Number, default: 0 },
    closingBalance: { type: Number, default: 0 },
    financialHealthScore: { type: Number, min: 0, max: 100 },
  },
  { timestamps: true },
);
snapshotSchema.plugin(toJSONPlugin);
snapshotSchema.index({ userId: 1, month: 1 }, { unique: true });

export const MonthlySnapshot = mongoose.model('MonthlySnapshot', snapshotSchema);
