const mongoose = require('mongoose');

let cached = global._mongoose;
if (!cached) cached = global._mongoose = { conn: null, promise: null };

module.exports = async function connectDB() {
  if (cached.conn) return cached.conn;
  const uri = process.env.MONGODB_URI || process.env.MONGODB_ATLAS_MONGODB_URI;
  if (!uri) throw new Error('MongoDB connection URI is not set');
  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  }
  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null; // allow the next request to retry
    throw e;
  }
  return cached.conn;
};
