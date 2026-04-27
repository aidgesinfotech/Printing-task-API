const express = require('express');
const router = express.Router();
const complaintsController = require('../controllers/complaintsController');
const { auth } = require('../middlewares/auth');

// ==================== CUSTOMER ROUTES ====================
// All routes require authentication

// Get all complaints for logged-in customer
router.get('/my-complaints', auth, complaintsController.getCustomerComplaints);

// Create a new complaint
router.post('/create', auth, complaintsController.createComplaint);

// Get complaint details with messages
router.get('/details/:id', auth, complaintsController.getComplaintDetails);

// Add message to a complaint
router.post('/:id/message', auth, complaintsController.addMessage);

// ==================== ADMIN ROUTES ====================
// These can be further protected with admin middleware if needed

// Get all complaints (with filters, search, pagination)
router.get('/admin/all', auth, complaintsController.getAllComplaints);

// Get complaint statistics
router.get('/admin/stats', auth, complaintsController.getComplaintStats);

// Get single complaint details (admin view)
router.get('/admin/details/:id', auth, complaintsController.getAdminComplaintDetails);

// Add admin message to complaint
router.post('/admin/:id/message', auth, complaintsController.addAdminMessage);

// Update complaint status/priority
router.put('/admin/:id/status', auth, complaintsController.updateComplaintStatus);

module.exports = router;
