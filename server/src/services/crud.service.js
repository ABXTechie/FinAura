// Generic user-scoped CRUD. Every query includes the authenticated user's id,
// so one user can never read or modify another user's records.
import mongoose from 'mongoose';
import { notFound } from '../utils/http.js';

export function makeCrudService(Model, label, { sort = { createdAt: 1 } } = {}) {
  const scoped = (user, id) => {
    if (!mongoose.isValidObjectId(id)) throw notFound(label);
    return { _id: id, userId: user._id };
  };
  return {
    list: (user, filter = {}) => Model.find({ ...filter, userId: user._id }).sort(sort),
    get: async (user, id) => {
      const doc = await Model.findOne(scoped(user, id));
      if (!doc) throw notFound(label);
      return doc;
    },
    create: (user, data) => Model.create({ ...data, userId: user._id }),
    update: async (user, id, data) => {
      const doc = await Model.findOneAndUpdate(scoped(user, id), { $set: data }, { returnDocument: 'after', runValidators: true });
      if (!doc) throw notFound(label);
      return doc;
    },
    remove: async (user, id) => {
      const doc = await Model.findOneAndDelete(scoped(user, id));
      if (!doc) throw notFound(label);
      return doc;
    },
  };
}
