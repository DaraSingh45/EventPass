const { loadEnv, env } = require('./src/config/env');

loadEnv();

const app = require('./src/app');
const connectDB = require('./src/config/db');

connectDB(env.mongoUri).then(() => {
  app.listen(env.port, () => {
    console.log(`EventPass API running on http://localhost:${env.port}`);
  });
});
