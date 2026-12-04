import mongoose from 'mongoose';
import { ALL_CATEGORIES } from '../../../shared/engine/categories.js';
import { RECURRENCES } from '../../../shared/engine/recurrence.js';
import { toJSONPlugin, isoDate, money } from './plugins.js';

const eventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    amount: money,
    eventType: { type: String, enum: ['income', 'expense', 'bill', 'emi'], required: true },
    date: isoDate(true),
    recurrence: { type: String, enum: RECURRENCES, default: 'none' },
    endDate: isoDate(false),
    category: { type: String, enum: [...ALL_CATEGORIES, 'Bills', 'Income'] },
    status: { type: String, enum: ['scheduled', 'completed', 'cancelled'], default: 'scheduled' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true },
);
eventSchema.plugin(toJSONPlugin);
eventSchema.index({ userId: 1, status: 1, date: 1 });

export const FinancialEvent = mongoose.model('FinancialEvent', eventSchema);
