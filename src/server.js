const fs = require('node:fs');
const envFile = fs.existsSync('.env.development.local') ? '.env.development.local' : '.env';
require('dotenv').config({ path: envFile });
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`MEDNEXA API running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
