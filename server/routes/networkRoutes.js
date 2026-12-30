const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const {
  getNetworkStatus,
  clearNetworkHistory
} = require('../controllers/healthController');

const router = express.Router();

// Strictly protect all Network Monitoring routes so ONLY Admin users can access them
router.use(protect, authorize('admin'));

router.get('/status', getNetworkStatus);
router.delete('/history', clearNetworkHistory);

module.exports = router;
