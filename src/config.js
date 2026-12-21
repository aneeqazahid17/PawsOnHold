// Central place for configuration. Everything secret comes from environment variables (.env).
require('dotenv').config();

const path = require('path');
const os = require('os');

const config = {
  port: process.env.PORT || 3000,
  env: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pawsonhold',
  jwtSecret: process.env.JWT_SECRET,
  allowedEmailDomains: (process.env.ALLOWED_EMAIL_DOMAINS || 'nust.edu.pk,seecs.edu.pk')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean),
  maxUploadBytes: 2 * 1024 * 1024, // 2 MB
  // Serverless hosts (Vercel) have a read-only disk except the temp folder, so photos go there (temporary storage).
  uploadDir: process.env.VERCEL ? os.tmpdir() : path.join(__dirname, '..', 'uploads'),
};

// Fail fast: the app must never run with a missing or weak signing secret.
if (!config.jwtSecret || config.jwtSecret.length < 16) {
  throw new Error('JWT_SECRET is missing or too short. Copy .env.example to .env and set a long random value.');
}

module.exports = config;
