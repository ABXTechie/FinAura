import { badRequest } from '../utils/http.js';

/** Validates req[source] against a zod schema and stores the parsed value on req.valid[source]. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return next(badRequest(details[0]?.message || 'Invalid request', details));
  }
  req.valid = { ...(req.valid || {}), [source]: result.data };
  next();
};
