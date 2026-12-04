import { ok } from '../utils/http.js';

/** Builds list/create/update/remove handlers for a user-scoped CRUD service. */
export function crudController(service) {
  return {
    list: async (req, res) => ok(res, (await service.list(req.user)).map((d) => d.toJSON())),
    create: async (req, res) => ok(res, (await service.create(req.user, req.valid.body)).toJSON(), 201),
    update: async (req, res) => ok(res, (await service.update(req.user, req.params.id, req.valid.body)).toJSON()),
    remove: async (req, res) => ok(res, { id: (await service.remove(req.user, req.params.id)).id }),
  };
}
