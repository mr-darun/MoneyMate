import { getEnv } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { logger } from './config/logger.js';
import { createApp } from './app.js';

async function main() {
  const env = getEnv();
  await connectDb(env.mongoUri);
  logger.info('Connected to MongoDB');

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info(`MoneyMate API listening on port ${env.port}`);
  });

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Failed to start server', { errorMessage: err.message });
  process.exit(1);
});
