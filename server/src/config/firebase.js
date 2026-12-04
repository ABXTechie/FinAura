import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { env } from './env.js';

let initialised = false;
let initError = null;

function credentialFromEnv() {
  if (env.FIREBASE_SERVICE_ACCOUNT_PATH) {
    const file = path.resolve(process.cwd(), env.FIREBASE_SERVICE_ACCOUNT_PATH);
    if (fs.existsSync(file)) return cert(JSON.parse(fs.readFileSync(file, 'utf8')));
    console.warn(`[auth] FIREBASE_SERVICE_ACCOUNT_PATH points to a missing file: ${file}`);
  }
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const json = JSON.parse(
      env.FIREBASE_SERVICE_ACCOUNT_JSON.trim().startsWith('{')
        ? env.FIREBASE_SERVICE_ACCOUNT_JSON
        : Buffer.from(env.FIREBASE_SERVICE_ACCOUNT_JSON, 'base64').toString('utf8'),
    );
    return cert(json);
  }
  if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
    return cert({ projectId: env.FIREBASE_PROJECT_ID, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY });
  }
  return null;
}

export function initFirebase() {
  if (initialised || initError) return initialised;
  try {
    const credential = credentialFromEnv();
    if (!credential) {
      initError = new Error('Firebase Admin credentials are not configured');
      if (!env.isTest) console.warn('[auth] Firebase Admin not configured; Google sign-in is disabled until credentials are set.');
      return false;
    }
    initializeApp({ credential });
    initialised = true;
    console.log('[auth] Firebase Admin initialised');
  } catch (err) {
    initError = err;
    console.error('[auth] Failed to initialise Firebase Admin:', err.message);
  }
  return initialised;
}

export function isFirebaseReady() {
  return initialised;
}

/** Verifies a Firebase ID token. Overridable in tests via setTokenVerifier. */
let verifier = async (token) => {
  if (!initFirebase()) {
    const e = new Error('Authentication service is not configured');
    e.status = 503;
    e.code = 'AUTH_NOT_CONFIGURED';
    throw e;
  }
  return getAuth().verifyIdToken(token, true);
};

export const verifyIdToken = (token) => verifier(token);
export function setTokenVerifier(fn) {
  verifier = fn;
}
