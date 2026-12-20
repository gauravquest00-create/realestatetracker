import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:3000', 'http://127.0.0.1:3000'];
  return raw.split(',').map((o) => o.trim()).filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  timezone: process.env.TZ || 'Asia/Kolkata',
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev_insecure_change_me_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  jwtRememberExpiresIn: process.env.JWT_REMEMBER_EXPIRES_IN || '30d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  corsOrigins: parseOrigins(process.env.CORS_ORIGINS),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'real_estate_tracker',
  },
  enableCronJobs: process.env.ENABLE_CRON_JOBS !== 'false',
};

export default env;
