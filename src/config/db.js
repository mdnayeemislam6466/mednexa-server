const mongoose = require('mongoose');

let cached = global._mongoose;
if (!cached) cached = global._mongoose = { conn: null, promise: null };

module.exports = async function connectDB() {
  if (mongoose.connection.readyState === 1) return cached.conn;
  if (mongoose.connection.readyState === 0 && cached.conn) {
    cached.conn = null;
    cached.promise = null;
  }
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  }
  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null; // allow the next request to retry
    throw e;
  }
  return cached.conn;
};
