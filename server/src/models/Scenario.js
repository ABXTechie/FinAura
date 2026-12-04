import mongoose from 'mongoose';
import { SCENARIO_TYPES } from '../../../shared/engine/simulation.js';
import { toJSONPlugin, isoDate } from './plugins.js';

const scenarioSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    scenarioType: { type: String, enum: Object.keys(SCENARIO_TYPES), required: true },
    amount: { type: Number, min: 0, max: 1e10, default: 0 },
    startDate: isoDate(true),
    frequency: { type: String, enum: ['none', 'weekly', 'monthly', 'quarterly', 'yearly'], default: 'none' },
    duration: { type: Number, min: 0, max: 360, default: 0 }, // months; 0 = ongoing
    targetId: { type: String, maxlength: 64 }, // recurring payment cancelled by a cancel_recurring scenario
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
scenarioSchema.plugin(toJSONPlugin);

export const Scenario = mongoose.model('Scenario', scenarioSchema);
