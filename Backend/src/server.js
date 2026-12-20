import app from './app.js';
import { env } from './config/environment.js';
import { connectDatabase } from './config/database.js';
import { startCronScheduler } from './schedulers/cronScheduler.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  try {
    await connectDatabase();
    startCronScheduler();

    app.listen(env.port, () => {
      logger.info(`Real Estate Tracker Backend running on http://localhost:${env.port}`);
    });
  } catch (err) {
    logger.error('Failed to start server', { error: err.message });
    process.exit(1);
  }
}

bootstrap();
