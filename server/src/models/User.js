import mongoose from 'mongoose';
import { toJSONPlugin } from './plugins.js';

const userSchema = new mongoose.Schema(
  {
    firebaseUid: { type: String, required: true, unique: true, index: true },
    name: { type: String, trim: true, maxlength: 120, default: '' },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
    profilePicture: { type: String, maxlength: 2048, default: '' },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    theme: { type: String, enum: ['dark', 'light', 'system'], default: 'dark' },
    lowBalanceThreshold: { type: Number, min: 0, max: 1e8, default: 5000 },
    authProvider: { type: String, enum: ['google', 'dev'], default: 'google' },
    lastSeenAt: { type: Date },
  },
  { timestamps: true },
);
userSchema.plugin(toJSONPlugin);

export const User = mongoose.model('User', userSchema);
