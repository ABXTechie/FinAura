import mongoose from 'mongoose';
import { toJSONPlugin, isoDate } from './plugins.js';

const accountSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    accountName: { type: String, required: true, trim: true, maxlength: 80, default: 'Primary account' },
    accountType: { type: String, enum: ['savings', 'current', 'cash', 'wallet', 'other'], default: 'savings' },
    openingBalance: { type: Number, default: 0, min: -1e10, max: 1e10 },
    openingDate: isoDate(false),
    isPrimary: { type: Boolean, default: true },
  },
  { timestamps: true },
);
accountSchema.plugin(toJSONPlugin);
accountSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { isPrimary: true } });

export const Account = mongoose.model('Account', accountSchema);
