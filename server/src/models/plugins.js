// Shared schema helpers: ISO calendar-date fields and clean JSON output (id instead of _id).
import { isISODate } from '../../../shared/engine/dates.js';

export const isoDate = (required = true) => ({
  type: String,
  required,
  validate: { validator: (v) => v == null || isISODate(v), message: 'Date must be a valid YYYY-MM-DD calendar date' },
});

export function toJSONPlugin(schema) {
  schema.set('toJSON', {
    virtuals: true,
    versionKey: false,
    transform(_doc, ret) {
      ret.id = String(ret._id);
      delete ret._id;
      if (ret.userId) ret.userId = String(ret.userId);
      if (ret.accountId) ret.accountId = String(ret.accountId);
      if (ret.goalId) ret.goalId = String(ret.goalId);
      return ret;
    },
  });
}

export const money = { type: Number, required: true, min: [0.01, 'Amount must be positive'], max: [1e10, 'Amount is too large'] };
