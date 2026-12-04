import mongoose from 'mongoose';
import { ok, notFound } from '../utils/http.js';
import { Account } from '../models/index.js';

export const list = async (req, res) => ok(res, (await Account.find({ userId: req.user._id }).sort({ isPrimary: -1, createdAt: 1 })).map((a) => a.toJSON()));

export const update = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound('Account');
  const acc = await Account.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { $set: req.valid.body }, { returnDocument: 'after', runValidators: true });
  if (!acc) throw notFound('Account');
  ok(res, acc.toJSON());
};
