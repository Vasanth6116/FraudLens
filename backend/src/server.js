import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/database.js';

const startServer = async () => {
  await connectDB();

  app.listen(env.PORT, () => {
    console.log(`FraudLens backend running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`);
  });
};

startServer();