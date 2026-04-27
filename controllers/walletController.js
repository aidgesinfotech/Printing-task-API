const db = require('../config/db');
const razorpayService = require('../services/razorpayService');

// Get wallet balance and deposit history
exports.getWalletDetails = async (req, res) => {
    try {
        const customerId = req.userDetails?.data?.id;
        
        if (!customerId) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized - Customer not found in token'
            });
        }

        // Get wallet balance from customers table
        const [customerRows] = await db.execute(
            'SELECT wallet_balance FROM customers WHERE id = ?',
            [customerId]
        );

        const walletBalance = customerRows[0]?.wallet_balance || 0;

        // Get deposit history
        const [deposits] = await db.execute(
            `SELECT id, amount, status, razorpay_payment_id, created_at 
             FROM customer_wallet_deposits 
             WHERE customer_id = ? 
             ORDER BY created_at DESC`,
            [customerId]
        );

        res.json({
            status: 'success',
            data: {
                walletBalance: parseFloat(walletBalance),
                deposits: deposits.map(d => ({
                    ...d,
                    amount: parseFloat(d.amount)
                }))
            }
        });
    } catch (error) {
        console.error('Error fetching wallet details:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to fetch wallet details'
        });
    }
};

// Create Razorpay order for wallet deposit
exports.createDepositOrder = async (req, res) => {
    try {
        const customerId = req.userDetails?.data?.id;
        const { amount } = req.body;

        if (!customerId) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized - Customer not found in token'
            });
        }

        if (!amount || amount < 1) {
            return res.status(400).json({
                status: 'error',
                message: 'Invalid amount. Minimum deposit is ₹1'
            });
        }

        // Get customer details
        const [customerRows] = await db.execute(
            'SELECT name, email, mobile FROM customers WHERE id = ?',
            [customerId]
        );

        const customer = customerRows[0];

        // Create Razorpay order
        const receipt = `WALLET_DEPOSIT_${customerId}_${Date.now()}`;
        const order = await razorpayService.createOrder(amount, receipt, {
            customerId: customerId.toString(),
            type: 'wallet_deposit'
        });

        // Insert pending deposit record
        const [result] = await db.execute(
            `INSERT INTO customer_wallet_deposits 
             (customer_id, amount, razorpay_order_id, status, notes) 
             VALUES (?, ?, ?, 'pending', ?)`,
            [customerId, amount, order.id, `Deposit of ₹${amount}`]
        );

        res.json({
            status: 'success',
            data: {
                orderId: order.id,
                amount: amount,
                currency: 'INR',
                depositId: result.insertId,
                keyId: razorpayService.keyId,
                customerName: customer.name,
                customerEmail: customer.email,
                customerMobile: customer.mobile
            }
        });
    } catch (error) {
        console.error('Error creating deposit order:', error);
        res.status(500).json({
            status: 'error',
            message: error.message || 'Failed to create deposit order'
        });
    }
};

// Verify and complete wallet deposit
exports.verifyDeposit = async (req, res) => {
    try {
        const customerId = req.userDetails?.data?.id;
        const {
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature
        } = req.body;

        if (!customerId) {
            return res.status(401).json({
                status: 'error',
                message: 'Unauthorized - Customer not found in token'
            });
        }

        if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
            return res.status(400).json({
                status: 'error',
                message: 'Missing payment verification details'
            });
        }

        // Verify payment signature
        const isValid = await razorpayService.verifyPayment(
            razorpayPaymentId,
            razorpayOrderId,
            razorpaySignature
        );

        if (!isValid) {
            // Update deposit status to failed
            await db.execute(
                `UPDATE customer_wallet_deposits 
                 SET status = 'failed', razorpay_payment_id = ?, razorpay_signature = ?
                 WHERE razorpay_order_id = ? AND customer_id = ?`,
                [razorpayPaymentId, razorpaySignature, razorpayOrderId, customerId]
            );

            return res.status(400).json({
                status: 'error',
                message: 'Invalid payment signature'
            });
        }

        // Get the deposit record
        const [depositRows] = await db.execute(
            `SELECT id, amount, status FROM customer_wallet_deposits 
             WHERE razorpay_order_id = ? AND customer_id = ?`,
            [razorpayOrderId, customerId]
        );

        if (depositRows.length === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'Deposit record not found'
            });
        }

        const deposit = depositRows[0];

        if (deposit.status === 'completed') {
            return res.json({
                status: 'success',
                message: 'Deposit already processed',
                data: { depositId: deposit.id }
            });
        }

        // Start transaction
        const connection = await db.getConnection();
        await connection.beginTransaction();

        try {
            // Update deposit status to completed
            await connection.execute(
                `UPDATE customer_wallet_deposits 
                 SET status = 'completed', 
                     razorpay_payment_id = ?, 
                     razorpay_signature = ?
                 WHERE id = ?`,
                [razorpayPaymentId, razorpaySignature, deposit.id]
            );

            // Update customer wallet balance
            await connection.execute(
                `UPDATE customers 
                 SET wallet_balance = wallet_balance + ?
                 WHERE id = ?`,
                [deposit.amount, customerId]
            );

            await connection.commit();

            // Get updated balance
            const [balanceRows] = await db.execute(
                'SELECT wallet_balance FROM customers WHERE id = ?',
                [customerId]
            );

            res.json({
                status: 'success',
                message: 'Deposit successful',
                data: {
                    depositId: deposit.id,
                    amount: parseFloat(deposit.amount),
                    newBalance: parseFloat(balanceRows[0]?.wallet_balance || 0)
                }
            });
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Error verifying deposit:', error);
        res.status(500).json({
            status: 'error',
            message: error.message || 'Failed to verify deposit'
        });
    }
};

// Get Razorpay key ID (public endpoint for frontend)
exports.getRazorpayKey = async (req, res) => {
    try {
        const credentials = await razorpayService.getCredentials();
        
        if (!credentials.keyId) {
            return res.status(500).json({
                status: 'error',
                message: 'Razorpay not configured'
            });
        }

        res.json({
            status: 'success',
            data: {
                keyId: credentials.keyId
            }
        });
    } catch (error) {
        console.error('Error fetching Razorpay key:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to fetch Razorpay configuration'
        });
    }
};

// Get all deposits for admin (with pagination)
exports.getAllDeposits = async (req, res) => {
    try {
        const { page = 1, limit = 10, status, customerId } = req.query;
        const offset = (Number(page) - 1) * Number(limit);

        let query = `
            SELECT wd.*, c.name as customer_name, c.email as customer_email 
            FROM customer_wallet_deposits wd
            JOIN customers c ON wd.customer_id = c.id
            WHERE 1=1
        `;
        const params = [];

        if (status) {
            query += ' AND wd.status = ?';
            params.push(status);
        }

        if (customerId) {
            query += ' AND wd.customer_id = ?';
            params.push(customerId);
        }

        query += ' ORDER BY wd.created_at DESC LIMIT ? OFFSET ?';
        params.push(Number(limit), offset);

        const [deposits] = await db.execute(query, params);

        // Get count
        let countQuery = `
            SELECT COUNT(*) as total 
            FROM customer_wallet_deposits wd
            JOIN customers c ON wd.customer_id = c.id
            WHERE 1=1
        `;
        const countParams = [];

        if (status) {
            countQuery += ' AND wd.status = ?';
            countParams.push(status);
        }

        if (customerId) {
            countQuery += ' AND wd.customer_id = ?';
            countParams.push(customerId);
        }

        const [countResult] = await db.execute(countQuery, countParams);
        const total = countResult[0]?.total || 0;

        res.json({
            status: 'success',
            data: {
                deposits: deposits.map(d => ({
                    ...d,
                    amount: parseFloat(d.amount)
                })),
                pagination: {
                    page: Number(page),
                    limit: Number(limit),
                    total,
                    totalPages: Math.ceil(total / Number(limit))
                }
            }
        });
    } catch (error) {
        console.error('Error fetching deposits:', error);
        res.status(500).json({
            status: 'error',
            message: 'Failed to fetch deposits'
        });
    }
};
