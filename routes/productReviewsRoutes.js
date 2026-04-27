const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/productReviewsController');
const { auth } = require('../middlewares/auth');

// Public
router.post('/products/:productId/reviews', ctrl.submitReview);
router.get('/products/:productId/reviews', ctrl.getApprovedReviews);

// Admin
router.get('/admin/products/:productId/reviews', auth, ctrl.getPendingReviews);
router.get('/admin/products/:productId/reviews/pending-count', auth, ctrl.getPendingCountByProduct);
router.patch('/admin/reviews/:reviewId/status', auth, ctrl.updateReviewStatus);
router.delete('/admin/reviews/:reviewId', auth, ctrl.deleteReview);

module.exports = router;
