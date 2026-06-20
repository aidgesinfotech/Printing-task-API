const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/influencersController');
const { auth } = require('../middlewares/auth');

// Public
router.get('/filters', ctrl.getFilterOptions);
router.get('/', ctrl.getAll);
// Specific routes BEFORE /:id wildcard
router.post('/bookings/complete', ctrl.completePaidBooking);
router.post('/bookings/razorpay/create', ctrl.createRazorpayOrder);
router.post('/bookings/razorpay/verify', ctrl.completePaidBooking);
router.post('/bookings', ctrl.createBooking);
router.get('/bookings', ctrl.getAllBookings);
router.get('/bookings/:id', ctrl.getBookingById);
// Wildcard last
router.get('/:id', ctrl.getById);

// Admin
router.get('/admin/all', auth, ctrl.getAllAdmin);
router.post('/', auth, ctrl.create);
router.put('/:id', auth, ctrl.update);
router.delete('/:id', auth, ctrl.remove);
router.get('/admin/bookings', auth, ctrl.getAllBookings);
router.get('/admin/bookings/:id', auth, ctrl.getBookingById);
router.patch('/admin/bookings/:id/status', auth, ctrl.updateBookingStatus);
router.patch('/admin/bookings/:id/tracking', auth, ctrl.updateBookingTracking);

module.exports = router;
