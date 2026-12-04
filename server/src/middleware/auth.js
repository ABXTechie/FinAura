import { env } from '../config/env.js';
import { verifyIdToken } from '../config/firebase.js';
import { User, Account } from '../models/index.js';
import { AppError, unauthorized } from '../utils/http.js';

function bearer(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
}

/**
 * Verifies the Firebase ID token and attaches the matching user record.
 * The user identity comes ONLY from the verified token — never from the request body or query.
 */
export async function requireAuth(req, _res, next) {
  const token = bearer(req);
  if (!token) return next(unauthorized());

  let identity;
  if (token.startsWith('dev:')) {
    if (!env.AUTH_DEV_MODE) return next(unauthorized('Invalid authentication token'));
    const handle = token.slice(4).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'developer';
    identity = { uid: `dev_${handle}`, name: 'Local Developer', email: `${handle}@localhost.dev`, picture: '', provider: 'dev' };
  } else {
    try {
      const decoded = await verifyIdToken(token);
      identity = { uid: decoded.uid, name: decoded.name || '', email: decoded.email || '', picture: decoded.picture || '', provider: 'google' };
    } catch (err) {
      if (err instanceof AppError || err.status === 503) return next(err);
      return next(unauthorized(err.code === 'auth/id-token-expired' ? 'Session expired, please sign in again' : 'Invalid authentication token'));
    }
  }

  const user = await User.findOneAndUpdate(
    { firebaseUid: identity.uid },
    {
      $setOnInsert: { firebaseUid: identity.uid, name: identity.name, authProvider: identity.provider },
      $set: { email: identity.email, profilePicture: identity.picture, lastSeenAt: new Date() },
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  await ensurePrimaryAccount(user);
  req.user = user;
  req.auth = { uid: identity.uid, provider: identity.provider };
  next();
}

export async function ensurePrimaryAccount(user) {
  const existing = await Account.findOne({ userId: user._id, isPrimary: true });
  if (existing) return existing;
  try {
    return await Account.create({ userId: user._id, accountName: 'Primary account', accountType: 'savings', openingBalance: 0, isPrimary: true });
  } catch {
    return Account.findOne({ userId: user._id, isPrimary: true });
  }
}
