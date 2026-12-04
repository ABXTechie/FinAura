// Seeds a user's private records with the sample profile.
// Usage: node scripts/seed-user.js --uid=<firebaseUid>
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/index.js';
import { ensurePrimaryAccount } from '../src/middleware/auth.js';
import { importSampleData } from '../src/services/user.service.js';

const uid = process.argv.find((a) => a.startsWith('--uid='))?.slice(6);
if (!uid) {
  console.error('Usage: node scripts/seed-user.js --uid=<firebaseUid>');
  process.exit(1);
}
await connectDB();
const user = await User.findOneAndUpdate({ firebaseUid: uid }, { $setOnInsert: { firebaseUid: uid, name: 'Seeded user' } }, { upsert: true, returnDocument: 'after' });
await ensurePrimaryAccount(user);
console.log('Seeded:', await importSampleData(user));
await mongoose.disconnect();
