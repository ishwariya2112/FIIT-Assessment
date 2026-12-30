import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

async function start() {
  try {
    await connectDB(env.mongodbUri);
    console.log(`Connected to MongoDB: ${env.mongodbUri}`);

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`FIIT Assessment API listening on http://localhost:${env.port}`);
      console.log(`Swagger docs available at http://localhost:${env.port}/api/docs`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
