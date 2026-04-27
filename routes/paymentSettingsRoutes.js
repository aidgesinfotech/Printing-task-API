const express = require('express');
const router = express.Router();
const paymentSettingsController = require('../controllers/paymentSettingsController');
const { auth } = require('../middlewares/auth');
const razorpayService = require('../services/razorpayService');

// Get payment settings
router.get('/',  paymentSettingsController.getPaymentSettings);

// Update payment settings
router.put('/', auth, paymentSettingsController.updatePaymentSettings);

// Get Razorpay credentials (public endpoint for frontend)
router.get('/rzp-details', async (req, res) => {
  try {
    const credentials = await razorpayService.getCredentials();

    if (!credentials.keyId) {
      return res.status(503).json({
        status: 'error',
        message: 'Razorpay is not configured. Please go to Admin → Payment Settings and enter your Razorpay Key ID and Key Secret.'
      });
    }

    res.json({
      status: 'success',
      data: {
        key_id: credentials.keyId
      }
    });
  } catch (error) {
    console.error('Error fetching Razorpay credentials:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch Razorpay credentials'
    });
  }
});

module.exports = router;
