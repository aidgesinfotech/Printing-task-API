const express = require('express');
const router = express.Router();
const walletController = require('../controllers/walletController');
const { auth } = require('../middlewares/auth');

// Customer routes (protected)
router.get('/details', auth, walletController.getWalletDetails);
router.post('/deposit/create', auth, walletController.createDepositOrder);
router.post('/deposit/verify', auth, walletController.verifyDeposit);

// Public route for Razorpay key
router.get('/razorpay-key', walletController.getRazorpayKey);

// Admin routes (protected - can add admin middleware if needed)
router.get('/deposits/all', auth, walletController.getAllDeposits);

module.exports = router;
