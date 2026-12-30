const connectDB = require('../server/config/db');
const { app } = require('../server/app');

module.exports = async (req, res) => {
  try {
    await connectDB();
  } catch (err) {
    // Allow /api/health and /api/network/status to report DB disconnected cleanly
    if (!req.url.startsWith('/api/health') && !req.url.startsWith('/api/network')) {
      return res.status(503).json({
        success: false,
        message: 'Database is currently unavailable. Please configure MONGO_URI and ensure MongoDB is running.'
      });
    }
  }
  return app(req, res);
};
