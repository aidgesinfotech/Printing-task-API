const express = require('express');
const router = express.Router();
const ordersController = require('../controllers/ordersController');
const razorpayService = require('../services/razorpayService');

// Create Razorpay order
router.post('/create-razorpay-order', async (req, res) => {
  try {
    const { amount, receipt } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid amount'
      });
    }

    const order = await razorpayService.createOrder(amount, receipt || `ORDER_${Date.now()}`);

    res.json({
      status: 'success',
      data: order
    });
  } catch (error) {
    console.error('Error creating Razorpay order:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to create order'
    });
  }
});

// Create order (after payment verification)
router.post('/', ordersController.createOrder);

// Get all orders (admin)
router.get('/admin/all', ordersController.getAllOrders);

// Get orders by customer ID
router.get('/customer/:customerId', ordersController.getOrdersByCustomer);

// Get order by ID
router.get('/:id', ordersController.getOrderById);

// Customer cancel request
router.post('/:id/cancel-request', ordersController.requestOrderCancel);

// Admin cancel request actions
router.put('/:id/cancel/approve', ordersController.approveOrderCancel);
router.put('/:id/cancel/reject', ordersController.rejectOrderCancel);

// Update order status
router.put('/:id/status', ordersController.updateOrderStatus);

module.exports = router;
