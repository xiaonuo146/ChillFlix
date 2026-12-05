// backend/routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');

// Chỉ cho phép admin truy cập các route này
router.use(protect, restrictTo('admin'));
router.get('/bookings', adminController.getAllBookings);
router.patch('/bookings/:code/checkin', adminController.checkinBooking);
router.get('/dashboard', adminController.getDashboardSummary);
router.get('/analytics', adminController.getAnalytics);

module.exports = router;
