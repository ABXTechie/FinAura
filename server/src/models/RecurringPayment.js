import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES } from '../../../shared/engine/categories.js';
import { FREQUENCIES } from '../../../shared/engine/recurrence.js';
import { toJSONPlugin, isoDate, money } from './plugins.js';

const recurringSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    amount: money,
    frequency: { type: String, enum: FREQUENCIES, required: true },
    nextBillingDate: isoDate(true),
    endDate: isoDate(false),
    category: { type: String, enum: EXPENSE_CATEGORIES, default: 'Subscriptions' },
    status: { type: String, enum: ['active', 'paused', 'cancelled'], default: 'active' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true },
);
recurringSchema.plugin(toJSONPlugin);
recurringSchema.index({ userId: 1, status: 1, nextBillingDate: 1 });

export const RecurringPayment = mongoose.model('RecurringPayment', recurringSchema);
