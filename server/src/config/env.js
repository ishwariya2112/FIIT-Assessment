import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/fiit_assessment_portal',
  jwtSecret: process.env.JWT_SECRET || 'fiit-dev-secret-change-in-production-32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'fiit_token',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  requireTrainerApproval: process.env.REQUIRE_TRAINER_APPROVAL === 'true',
};
