import { ok } from '../utils/http.js';
import { User } from '../models/index.js';
import { loadState } from '../services/state.service.js';
import { deleteAccount, deleteFinancialData, importSampleData } from '../services/user.service.js';

export const me = (req, res) => ok(res, req.user.toJSON());

export const updateMe = async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { $set: req.valid.body }, { returnDocument: 'after', runValidators: true });
  ok(res, user.toJSON());
};

export const state = async (req, res) => ok(res, await loadState(req.user));
export const deleteData = async (req, res) => ok(res, await deleteFinancialData(req.user));
export const deleteMe = async (req, res) => {
  await deleteAccount(req.user);
  ok(res, { deleted: true });
};
export const importSample = async (req, res) => ok(res, await importSampleData(req.user), 201);
