import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

const FALLBACK_DNS = (process.env.DNS_FALLBACK_SERVERS || '1.1.1.1,8.8.8.8')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/**
 * mongodb+srv:// URIs need a DNS SRV lookup. Some machines (VPNs, local DNS proxies on 127.0.0.1)
 * answer the OS resolver but refuse Node's direct DNS queries. If the SRV lookup fails, retry with
 * public resolvers so local development and hosting both work.
 */
async function ensureSrvResolvable(uri) {
  if (!uri.startsWith('mongodb+srv://')) return;
  const host = uri.slice('mongodb+srv://'.length).split('@').pop().split(/[/?]/)[0];
  try {
    await dns.promises.resolveSrv(`_mongodb._tcp.${host}`);
  } catch (err) {
    if (!['ECONNREFUSED', 'ETIMEOUT', 'ESERVFAIL', 'ECONNRESET'].includes(err.code)) return;
    console.warn(`[db] SRV lookup via ${dns.getServers().join(', ')} failed (${err.code}); retrying with ${FALLBACK_DNS.join(', ')}`);
    dns.setServers(FALLBACK_DNS);
  }
}

export async function connectDB(uri = env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is not set. See server/.env.example.');
  if (uri.includes('<db_password>')) throw new Error('MONGODB_URI still contains the <db_password> placeholder.');
  await ensureSrvResolvable(uri);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  console.log(`[db] connected to ${mongoose.connection.host}/${mongoose.connection.name}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
