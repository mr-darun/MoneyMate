import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

let mongoServer = null;

export async function setupTestEnv() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test_access_secret_key_minimum_32_characters_long';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_key_minimum_32_characters_long';
  process.env.BCRYPT_ROUNDS = '4';
  process.env.CORS_ORIGIN = 'http://localhost:5173';
}

export async function startTestDb() {
  await setupTestEnv();
  const cachedMongod = path.join(os.homedir(), '.cache', 'mongodb-binaries', 'mongod-7.0.24.exe');
  const options = fs.existsSync(cachedMongod)
    ? { binary: { systemBinary: cachedMongod } }
    : {};
  mongoServer = await MongoMemoryServer.create(options);
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
}

export async function clearTestDb() {
  if (mongoose.connection.readyState !== 1) return;
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function stopTestDb() {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}
