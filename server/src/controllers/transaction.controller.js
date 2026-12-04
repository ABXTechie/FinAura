import { ok } from '../utils/http.js';
import { suggestCategory } from '../../../shared/engine/categories.js';
import { listTransactions, createTransaction, updateTransaction, deleteTransaction } from '../services/transaction.service.js';

export const list = async (req, res) => {
  const r = await listTransactions(req.user, req.valid.query);
  ok(res, { ...r, items: r.items.map((t) => t.toJSON()) });
};

export const create = async (req, res) => {
  const { doc, replayed } = await createTransaction(req.user, req.valid.body);
  ok(res, { ...doc.toJSON(), replayed }, replayed ? 200 : 201);
};

export const update = async (req, res) => ok(res, (await updateTransaction(req.user, req.params.id, req.valid.body)).toJSON());
export const remove = async (req, res) => ok(res, { id: (await deleteTransaction(req.user, req.params.id)).id });
export const suggest = (req, res) => ok(res, suggestCategory(String(req.query.text || '').slice(0, 200), ['income', 'expense'].includes(req.query.type) ? req.query.type : null));
