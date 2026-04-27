const db = require('../config/db');

// PUBLIC: Submit a review (pending by default)
exports.submitReview = async (req, res) => {
    try {
        const { productId } = req.params;
        const { customerName, customerEmail, rating, reviewText, customerId } = req.body;

        if (!customerName || !rating) {
            return res.status(400).json({ error: 'Name and rating are required' });
        }
        if (rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'Rating must be between 1 and 5' });
        }

        await db.query(
            `INSERT INTO product_reviews (product_id, customer_id, customer_name, customer_email, rating, review_text, status)
             VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
            [productId, customerId || null, customerName, customerEmail || null, rating, reviewText || null]
        );

        res.status(201).json({ status: 'success', message: 'Review submitted. It will appear after approval.' });
    } catch (err) {
        console.error('Error submitting review:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// PUBLIC: Get approved reviews for a product
exports.getApprovedReviews = async (req, res) => {
    try {
        const { productId } = req.params;
        const { page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;

        const [reviews] = await db.query(
            `SELECT id, customer_name, rating, review_text, created_at
             FROM product_reviews
             WHERE product_id = ? AND status = 'approved'
             ORDER BY created_at DESC LIMIT ? OFFSET ?`,
            [productId, parseInt(limit), offset]
        );

        const [[{ total }]] = await db.query(
            `SELECT COUNT(*) as total FROM product_reviews WHERE product_id = ? AND status = 'approved'`,
            [productId]
        );

        const [[stats]] = await db.query(
            `SELECT AVG(rating) as avgRating, COUNT(*) as totalReviews
             FROM product_reviews WHERE product_id = ? AND status = 'approved'`,
            [productId]
        );

        res.status(200).json({
            status: 'success',
            data: reviews,
            stats: {
                avgRating: parseFloat(stats.avgRating || 0).toFixed(1),
                totalReviews: stats.totalReviews || 0
            },
            pagination: {
                page: parseInt(page), limit: parseInt(limit),
                total, totalPages: Math.ceil(total / limit)
            }
        });
    } catch (err) {
        console.error('Error fetching reviews:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// ADMIN: Get pending reviews for a product
exports.getPendingReviews = async (req, res) => {
    try {
        const { productId } = req.params;
        const { page = 1, limit = 20, status = 'pending' } = req.query;
        const offset = (page - 1) * limit;

        const [reviews] = await db.query(
            `SELECT r.*, p.title as productTitle
             FROM product_reviews r
             LEFT JOIN products p ON r.product_id = p.id
             WHERE r.product_id = ? AND r.status = ?
             ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
            [productId, status, parseInt(limit), offset]
        );

        const [[{ total }]] = await db.query(
            `SELECT COUNT(*) as total FROM product_reviews WHERE product_id = ? AND status = ?`,
            [productId, status]
        );

        res.status(200).json({
            status: 'success',
            data: reviews,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / limit) }
        });
    } catch (err) {
        console.error('Error fetching pending reviews:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// ADMIN: Update review status (approve/reject)
exports.updateReviewStatus = async (req, res) => {
    try {
        const { reviewId } = req.params;
        const { status } = req.body;

        if (!['approved', 'rejected', 'pending'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }

        const [result] = await db.query(
            `UPDATE product_reviews SET status = ? WHERE id = ?`,
            [status, reviewId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Review not found' });
        }

        res.status(200).json({ status: 'success', message: `Review ${status}` });
    } catch (err) {
        console.error('Error updating review status:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// ADMIN: Delete review
exports.deleteReview = async (req, res) => {
    try {
        const { reviewId } = req.params;
        await db.query(`DELETE FROM product_reviews WHERE id = ?`, [reviewId]);
        res.status(200).json({ status: 'success', message: 'Review deleted' });
    } catch (err) {
        console.error('Error deleting review:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
};

// ADMIN: Get pending count per product (for badge)
exports.getPendingCountByProduct = async (req, res) => {
    try {
        const { productId } = req.params;
        const [[{ count }]] = await db.query(
            `SELECT COUNT(*) as count FROM product_reviews WHERE product_id = ? AND status = 'pending'`,
            [productId]
        );
        res.status(200).json({ status: 'success', data: { count } });
    } catch (err) {
        res.status(500).json({ error: 'Internal server error' });
    }
};
