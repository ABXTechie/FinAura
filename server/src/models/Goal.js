import mongoose from 'mongoose';
import { GOAL_TYPES } from '../../../shared/engine/goals.js';
import { toJSONPlugin, isoDate } from './plugins.js';

const goalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    goalType: { type: String, enum: Object.keys(GOAL_TYPES), default: 'other' },
    targetAmount: { type: Number, required: true, min: [1, 'Target must be positive'], max: 1e10 },
    targetDate: isoDate(false),
    // Amount already saved elsewhere when the goal was created (contributions are transactions).
    initialAmount: { type: Number, min: 0, max: 1e10, default: 0 },
    plan: {
      amount: { type: Number, min: 0, max: 1e10 },
      day: { type: Number, min: 1, max: 28 },
    },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true },
);
goalSchema.plugin(toJSONPlugin);
goalSchema.index({ userId: 1, status: 1, targetDate: 1 });

export const Goal = mongoose.model('Goal', goalSchema);
