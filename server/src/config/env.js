// Loads environment variables once and fails fast if a required one is missing,
// so a misconfigured server never starts half-working.
require('dotenv').config({ quiet: true });

const required = ['MONGO_URI', 'JWT_SECRET'];

function loadEnv() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length && process.env.NODE_ENV !== 'test') {
    console.error(`Missing environment variables: ${missing.join(', ')}`);
    console.error('Copy server/.env.example to server/.env and fill it in.');
    process.exit(1);
  }
}

module.exports = {
  loadEnv,
  env: {
    port: Number(process.env.PORT) || 5000,
    mongoUri: process.env.MONGO_URI,
    jwtSecret: process.env.JWT_SECRET || 'test-secret',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    nodeEnv: process.env.NODE_ENV || 'development',
  },
};
