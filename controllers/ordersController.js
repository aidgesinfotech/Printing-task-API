const db = require('../config/db');
const { insertWalletTransaction } = require('../services/walletTransactionService');
const {
  resolvePaymentSplit,
  debitWalletForPayment,
  roundMoney
} = require('../services/walletPaymentService');
const {
  OrderStatus,
  ADMIN_STATUS_TRANSITIONS,
  CANCELLABLE_BY_CUSTOMER,
  CANCEL_PENDING_STATUSES,
  getStatusLabel
} = require('../constants/orderStatus');
const { validateCouponInTransaction, recordCouponUse } = require('../services/couponService');
const { verifyRazorpayGatewayPayment } = require('../services/paymentCompletionHelper');

async function getOrderByIdInternal(id) {
  const [rows] = await db.execute('SELECT * FROM orders WHERE id = ?', [id]);
  return rows[0] || null;
}

function isOrderPaid(order) {
  const ps = order.payment_status;
  return ps === true || ps === 1 || ps === '1' || ps === 'paid' || ps === 'Paid';
}

function isPaymentRefunded(order) {
  const ps = order.payment_status;
  return ps === 'refunded' || order.wallet_refunded === 1;
}

/** Razorpay payment done on frontend → treat as paid when payment id exists */
function normalizeOrderRow(order) {
  if (!order) return order;
  const row = { ...order };
  const walletPaid = parseFloat(row.wallet_amount_paid) || 0;
  const gatewayPaid = parseFloat(row.gateway_amount_paid) || 0;
  if (!isPaymentRefunded(row)) {
    if (row.razorpay_payment_id || walletPaid > 0 || gatewayPaid > 0) {
      row.payment_status = 'paid';
    }
  }
  return row;
}

function normalizeOrdersList(orders) {
  return (orders || []).map(normalizeOrderRow);
}

async function safeRollback(conn, transactionStarted) {
  if (!conn || !transactionStarted) return;
  try {
    await conn.rollback();
  } catch (err) {
    console.warn('Rollback skipped:', err.message);
  }
}

async function safeRelease(conn) {
  if (!conn) return;
  try {
    conn.release();
  } catch (err) {
    console.warn('Connection release skipped:', err.message);
  }
}

async function refundOrderToWallet(order, conn) {
  if (!order || order.wallet_refunded === 1) {
    return { refunded: false, amount: 0 };
  }

  const customerId = order.customer_id;
  const amount = parseFloat(order.total_amount) || 0;
  if (!customerId || amount <= 0 || !isOrderPaid(order)) {
    return { refunded: false, amount: 0 };
  }

  const executor = conn || db;

  await executor.execute(
    'UPDATE customers SET wallet_balance = wallet_balance + ? WHERE id = ?',
    [amount, customerId]
  );

  const productHint = order.product_title
    ? ` · ${String(order.product_title).slice(0, 40)}`
    : '';

  await insertWalletTransaction(executor, {
    customerId,
    amount,
    entryType: 'credit',
    transactionType: 'refund',
    reason: `Order cancel refund${productHint}`,
    referenceLabel: order.order_number,
    orderId: order.id,
    status: 'completed',
    notes: `Refund ₹${amount} for ${order.order_number}`
  });

  await executor.execute(
    `UPDATE orders SET wallet_refunded = 1, payment_status = 'refunded' WHERE id = ?`,
    [order.id]
  );

  return { refunded: true, amount };
}

exports.createOrder = async (req, res) => {
  let poolConnection = null;
  let transactionStarted = false;

  try {
    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      orderData,
      walletAmount: walletAmountBody
    } = req.body;

    if (!orderData) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing order data'
      });
    }

    const customerId = Number(orderData.customerId);
    if (!customerId) {
      return res.status(400).json({
        status: 'error',
        message: 'Customer ID is required'
      });
    }

    const item = orderData.items && orderData.items.length > 0 ? orderData.items[0] : {};
    const grossSubtotal = roundMoney(Number(item.totalPrice) || Number(orderData.totalAmount) || 0);
    if (grossSubtotal <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid order amount'
      });
    }

    poolConnection = await db.getConnection();
    await poolConnection.beginTransaction();
    transactionStarted = true;

    let payableTotal = grossSubtotal;
    let couponMeta = null;
    const rawCoupon = orderData.couponCode || orderData.coupon_code || '';
    if (String(rawCoupon).trim()) {
      const designIdEarly = item.designId || null;
      const scope = designIdEarly ? 'design_purchase' : 'products';
      const vr = await validateCouponInTransaction(poolConnection, {
        rawCode: rawCoupon,
        requestedScope: scope,
        subtotal: grossSubtotal,
        customerId
      });
      if (!vr.ok) {
        await safeRollback(poolConnection, transactionStarted);
        return res.status(400).json({
          status: 'error',
          message: vr.message
        });
      }
      payableTotal = vr.payableTotal;
      couponMeta = { id: vr.coupon.id, code: vr.codeSnapshot, discount: vr.discountAmount };
    }

    const split = await resolvePaymentSplit(
      {
        customerId,
        totalAmount: payableTotal,
        walletAmountRequested:
          walletAmountBody !== undefined && walletAmountBody !== null
            ? walletAmountBody
            : undefined
      },
      poolConnection
    );

    try {
      await verifyRazorpayGatewayPayment(split, {
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature
      });
    } catch (payErr) {
      await safeRollback(poolConnection, transactionStarted);
      return res.status(400).json({
        status: 'error',
        message: payErr.message
      });
    }

    const orderNumber = 'ORD-' + Date.now();

    let designJson = null;
    const designId = item.designId || null;
    if (designId) {
      try {
        const [designRows] = await poolConnection.execute(
          'SELECT * FROM design_studio_designs WHERE id = ?',
          [designId]
        );
        if (designRows.length > 0) {
          designJson = JSON.stringify(designRows[0]);
        }
      } catch (e) {
        console.error('Failed to fetch design JSON:', e.message);
      }
    }

    const paymentId =
      split.gatewayAmount > 0 ? String(razorpayPaymentId || '').trim() : null;
    const rzpOrderId =
      split.gatewayAmount > 0 ? String(razorpayOrderId || '').trim() : null;

    const sql = `INSERT INTO orders (
      order_number, customer_id, total_amount, payment_status, order_status, order_flow_version,
      razorpay_order_id, razorpay_payment_id, shipping_address, billing_address,
      customer_name, customer_email, customer_phone, notes,
      product_id, product_title, product_image, quantity, pack_size,
      total_items, price_per_item, total_price, variations, design_files,
      design_id, design_json, wallet_amount_paid, gateway_amount_paid, payment_method,
      coupon_id, coupon_code, coupon_discount_amount
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const params = [
      orderNumber,
      customerId,
      payableTotal,
      'paid',
      OrderStatus.ORDER_CREATED,
      2,
      rzpOrderId,
      paymentId,
      orderData.shippingAddress ? JSON.stringify(orderData.shippingAddress) : null,
      orderData.billingAddress ? JSON.stringify(orderData.billingAddress) : null,
      orderData.customerName || null,
      orderData.customerEmail || null,
      orderData.customerPhone || null,
      orderData.notes || null,
      item.productId || null,
      item.productTitle || null,
      item.productImage || null,
      item.quantity || 1,
      item.packSize || 1,
      item.totalItems || 1,
      item.pricePerItem || 0,
      item.totalPrice || 0,
      item.variations ? JSON.stringify(item.variations) : null,
      item.designFiles ? JSON.stringify(item.designFiles) : null,
      designId,
      designJson,
      split.walletAmount,
      split.gatewayAmount,
      split.paymentMethod,
      couponMeta ? couponMeta.id : null,
      couponMeta ? couponMeta.code : null,
      couponMeta ? couponMeta.discount : 0
    ];

    const [result] = await poolConnection.execute(sql, params);
    const orderId = result.insertId;

    if (couponMeta && couponMeta.discount > 0) {
      await recordCouponUse(poolConnection, {
        couponId: couponMeta.id,
        customerId,
        entityType: 'order',
        entityId: orderId,
        discountAmount: couponMeta.discount,
        codeSnapshot: couponMeta.code
      });
    }

    if (split.walletAmount > 0) {
      await debitWalletForPayment(poolConnection, {
        customerId,
        amount: split.walletAmount,
        referenceLabel: orderNumber,
        orderId,
        reason: `Order payment · ${orderNumber}`,
        notes: `₹${split.walletAmount} from wallet for ${orderNumber}`
      });
    }

    if (designId) {
      await poolConnection.execute(
        `UPDATE design_studio_designs
         SET is_booked = 1,
             booked_at = COALESCE(booked_at, NOW()),
             booked_order_id = COALESCE(booked_order_id, ?)
         WHERE id = ? AND customerId = ?`,
        [orderId, designId, customerId]
      );
    }

    await poolConnection.commit();
    transactionStarted = false;

    res.json({
      status: 'success',
      message: 'Order created successfully',
      data: {
        id: orderId,
        orderNumber,
        walletAmountPaid: split.walletAmount,
        gatewayAmountPaid: split.gatewayAmount,
        paymentMethod: split.paymentMethod
      }
    });
  } catch (error) {
    await safeRollback(poolConnection, transactionStarted);
    console.error('Error creating order:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to create order'
    });
  } finally {
    await safeRelease(poolConnection);
  }
};

exports.getAllOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', order_status } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let query = 'SELECT * FROM orders WHERE 1=1';
    const params = [];

    if (search) {
      query += ' AND (order_number LIKE ? OR customer_name LIKE ? OR customer_email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (req.query.cancel_pending === '1' || req.query.cancel_pending === 'true') {
      query += ` AND order_status IN (${CANCEL_PENDING_STATUSES.join(',')})`;
    } else if (order_status !== undefined && order_status !== null && order_status !== '') {
      if (Number(order_status) === -1) {
        query += ` AND order_status NOT IN (${OrderStatus.REFUNDED}, ${OrderStatus.DELIVERED})`;
      } else if (Number(order_status) === -2) {
        query += ` AND order_status IN (${OrderStatus.ORDER_CREATED}, ${OrderStatus.UNDER_REVIEW})`;
      } else {
        query += ' AND order_status = ?';
        params.push(Number(order_status));
      }
    }

    const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total');
    const [countResult] = await db.query(countQuery, params);
    const total = countResult[0]?.total || 0;

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), offset);

    const [orders] = await db.query(query, params);
    const normalizedOrders = normalizeOrdersList(orders);

    res.json({
      status: 'success',
      data: {
        orders: normalizedOrders,
        total,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit))
        }
      }
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch orders'
    });
  }
};

exports.getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await getOrderByIdInternal(id);

    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Order not found'
      });
    }

    res.json({
      status: 'success',
      data: normalizeOrderRow(order)
    });
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch order'
    });
  }
};

exports.getOrdersByCustomer = async (req, res) => {
  try {
    const { customerId } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const query = 'SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?';
    const [orders] = await db.query(query, [customerId, Number(limit), offset]);

    const [countResult] = await db.query(
      'SELECT COUNT(*) as total FROM orders WHERE customer_id = ?',
      [customerId]
    );
    const total = countResult[0]?.total || 0;

    res.json({
      status: 'success',
      data: normalizeOrdersList(orders),
      total,
      page: Number(page),
      limit: Number(limit)
    });
  } catch (error) {
    console.error('Error fetching customer orders:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch customer orders'
    });
  }
};

exports.requestOrderCancel = async (req, res) => {
  try {
    const { id } = req.params;
    const { customerId, reason } = req.body;

    if (!customerId) {
      return res.status(400).json({ status: 'error', message: 'Customer ID is required' });
    }

    const order = await getOrderByIdInternal(id);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found' });
    }

    if (Number(order.customer_id) !== Number(customerId)) {
      return res.status(403).json({ status: 'error', message: 'Not allowed to cancel this order' });
    }

    const currentStatus = Number(order.order_status);

    if (CANCEL_PENDING_STATUSES.includes(currentStatus)) {
      return res.status(400).json({ status: 'error', message: 'Cancel request already submitted' });
    }

    if (currentStatus === OrderStatus.REFUNDED) {
      return res.status(400).json({ status: 'error', message: 'Order is already refunded' });
    }

    if ([OrderStatus.SHIPPED, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED].includes(currentStatus)) {
      return res.status(400).json({
        status: 'error',
        message: 'This order can no longer be cancelled'
      });
    }

    if (!CANCELLABLE_BY_CUSTOMER.includes(currentStatus)) {
      return res.status(400).json({ status: 'error', message: 'Order cannot be cancelled at this stage' });
    }

    await db.execute(
      `UPDATE orders SET
        order_status = ?,
        status_before_cancel = ?,
        cancel_reason = ?,
        cancel_requested_at = NOW()
       WHERE id = ?`,
      [
        OrderStatus.CANCEL_REQUEST,
        currentStatus,
        reason || null,
        id
      ]
    );

    res.json({
      status: 'success',
      message: 'Cancel request submitted. Admin will review shortly.'
    });
  } catch (error) {
    console.error('Error requesting order cancel:', error);
    res.status(500).json({ status: 'error', message: 'Failed to submit cancel request' });
  }
};

exports.approveOrderCancel = async (req, res) => {
  let poolConnection = null;
  let transactionStarted = false;

  try {
    const { id } = req.params;
    const order = await getOrderByIdInternal(id);

    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found' });
    }

    const cancelStatus = Number(order.order_status);
    if (!CANCEL_PENDING_STATUSES.includes(cancelStatus)) {
      return res.status(400).json({ status: 'error', message: 'No pending cancel request for this order' });
    }

    poolConnection = await db.getConnection();
    await poolConnection.beginTransaction();
    transactionStarted = true;

    await poolConnection.execute(
      'UPDATE orders SET order_status = ? WHERE id = ?',
      [OrderStatus.REFUNDED, id]
    );

    const refundResult = await refundOrderToWallet(
      { ...order, order_status: OrderStatus.REFUNDED },
      poolConnection
    );

    await poolConnection.commit();
    transactionStarted = false;

    res.json({
      status: 'success',
      message: refundResult.refunded
        ? `Order cancelled. ₹${refundResult.amount} credited to customer wallet.`
        : 'Order cancelled successfully.',
      data: { refunded: refundResult.refunded, amount: refundResult.amount }
    });
  } catch (error) {
    await safeRollback(poolConnection, transactionStarted);
    console.error('Error approving order cancel:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to approve cancellation'
    });
  } finally {
    await safeRelease(poolConnection);
  }
};

exports.rejectOrderCancel = async (req, res) => {
  try {
    const { id } = req.params;
    const { adminNote } = req.body;

    const order = await getOrderByIdInternal(id);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found' });
    }

    const cancelStatus = Number(order.order_status);
    if (!CANCEL_PENDING_STATUSES.includes(cancelStatus)) {
      return res.status(400).json({ status: 'error', message: 'No pending cancel request for this order' });
    }

    const restoreStatus = order.status_before_cancel || OrderStatus.ORDER_CREATED;

    await db.execute(
      `UPDATE orders SET
        order_status = ?,
        cancel_reason = ?,
        cancel_requested_at = NULL,
        status_before_cancel = NULL
       WHERE id = ?`,
      [
        restoreStatus,
        adminNote ? `Admin rejected cancel: ${adminNote}` : order.cancel_reason,
        id
      ]
    );

    res.json({
      status: 'success',
      message: 'Cancel request rejected. Order restored to previous status.'
    });
  } catch (error) {
    console.error('Error rejecting order cancel:', error);
    res.status(500).json({ status: 'error', message: 'Failed to reject cancellation' });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { order_status, rejectionReason } = req.body;
    const newStatus = Number(order_status);

    if (!newStatus) {
      return res.status(400).json({ status: 'error', message: 'Order status is required' });
    }

    const order = await getOrderByIdInternal(id);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found' });
    }

    const currentStatus = Number(order.order_status);

    if (CANCEL_PENDING_STATUSES.includes(currentStatus) && newStatus !== OrderStatus.CANCELLATION_REVIEW) {
      return res.status(400).json({
        status: 'error',
        message: 'Use Approve/Reject cancel actions for cancel requests'
      });
    }

    const allowed = ADMIN_STATUS_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(newStatus)) {
      return res.status(400).json({
        status: 'error',
        message: `Cannot change status from ${getStatusLabel(currentStatus)} to ${getStatusLabel(newStatus)}`
      });
    }

    let cancelReason = order.cancel_reason;
    if (newStatus === OrderStatus.REFUNDED && rejectionReason) {
      cancelReason = rejectionReason;
    }

    await db.execute(
      'UPDATE orders SET order_status = ?, cancel_reason = ? WHERE id = ?',
      [newStatus, cancelReason, id]
    );

    let refundResult = { refunded: false, amount: 0 };
    if (newStatus === OrderStatus.REFUNDED && !isPaymentRefunded(order)) {
      let poolConnection = null;
      let transactionStarted = false;
      try {
        poolConnection = await db.getConnection();
        await poolConnection.beginTransaction();
        transactionStarted = true;
        refundResult = await refundOrderToWallet(order, poolConnection);
        await poolConnection.commit();
        transactionStarted = false;
      } catch (refundErr) {
        await safeRollback(poolConnection, transactionStarted);
        console.error('Wallet refund failed (order status still updated):', refundErr);
      } finally {
        await safeRelease(poolConnection);
      }
    }

    const message =
      refundResult.refunded && newStatus === OrderStatus.REFUNDED
        ? `Order refunded. ₹${refundResult.amount} credited to customer wallet.`
        : 'Order status updated successfully';

    res.json({
      status: 'success',
      message,
      data: {
        refunded: refundResult.refunded,
        refundAmount: refundResult.amount
      }
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to update order status'
    });
  }
};
