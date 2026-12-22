// Vercel serverless entry: reuse the cached Mongo connection between invocations.
require('dotenv').config();
const app = require('../src/app');
const connectDB = require('../src/config/db');

module.exports = async (req, res) => {
  try {
    await connectDB();
  } catch (e) {
    return res.status(500).json({ message: 'Database connection failed' });
  }
  return app(req, res);
};
