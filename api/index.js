// Vercel entry point: runs the same Express app as server.js, but as a serverless function.
// The database connection is created on the first request and reused while the function stays warm.
const mongoose = require('mongoose');
const config = require('../src/config');
const app = require('../src/app');

let connecting = null;
function connect() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) {
    connecting = mongoose
      .connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 })
      .catch((err) => { connecting = null; throw err; });
  }
  return connecting;
}

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'The database is not reachable right now. Please try again.' }));
  }
  return app(req, res);
};
