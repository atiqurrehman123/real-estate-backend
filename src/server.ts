import { app } from './app';
import { connectDB } from './config/db';
import { env } from './config/env';
import { startAlertScheduler } from './services/alertScheduler';

async function start() {
  try {
    await connectDB();
    startAlertScheduler();
    app.listen(env.port, () => {
      console.log(`🚀 API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
