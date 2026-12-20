import mongoose from 'mongoose';
import { env } from './environment.js';
import { logger } from '../utils/logger.js';

export async function connectDatabase() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is missing. Configure your MongoDB Atlas connection string in Backend/.env');
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(env.mongodbUri, {
    maxPoolSize: 15,
    serverSelectionTimeoutMS: 10000,
  });

  logger.info('Connected to MongoDB Atlas');
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  logger.info('Disconnected from MongoDB Atlas');
}
