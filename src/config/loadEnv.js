const fs = require('node:fs');
const path = require('node:path');
const dotenv = require('dotenv');

module.exports = function loadEnv(projectRoot = path.resolve(__dirname, '../..')) {
  const inheritedKeys = new Set(Object.keys(process.env));
  const fileValues = {};

  for (const fileName of ['.env', '.env.development.local']) {
    const filePath = path.join(projectRoot, fileName);
    if (fs.existsSync(filePath)) {
      Object.assign(fileValues, dotenv.parse(fs.readFileSync(filePath)));
    }
  }

  for (const [key, value] of Object.entries(fileValues)) {
    if (!inheritedKeys.has(key)) {
      process.env[key] = value;
    }
  }
};
