// Test harness: in-memory MongoDB, pinned "today", and a fake Firebase token verifier.
process.env.NODE_ENV = 'test';
process.env.FINAURA_TODAY = '2026-12-04';
process.env.AI_PROVIDER = 'none';
process.env.ENABLE_CRON = 'false';
process.env.AUTH_DEV_MODE = 'false'; // explicit, so a developer's local .env can't leak in

import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

let mongod;

export async function setup() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri('finaura-test'));
  const { setTokenVerifier } = await import('../src/config/firebase.js');
  setTokenVerifier(async (token) => {
    const m = /^valid-(\w+)$/.exec(token);
    if (!m) {
      const e = new Error('bad token');
      e.code = 'auth/argument-error';
      throw e;
    }
    return { uid: `uid-${m[1]}`, name: m[1], email: `${m[1]}@example.com` };
  });
  const { createApp } = await import('../src/app.js');
  const models = await import('../src/models/index.js');
  await Promise.all(Object.values(models).map((M) => M.syncIndexes()));
  return createApp();
}

export async function teardown() {
  await mongoose.disconnect();
  await mongod?.stop();
}

export async function resetDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export const auth = (name) => ({ Authorization: `Bearer valid-${name}` });
