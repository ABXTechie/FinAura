// Runs the API against a throwaway in-memory MongoDB. Handy for local development and demos
// when you don't have MongoDB Atlas set up yet. Data is lost when the process stops.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongod.getUri('finaura');
console.log('[dev-memory] in-memory MongoDB at', process.env.MONGODB_URI);
await import('../src/server.js');

const stop = async () => {
  await mongod.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
