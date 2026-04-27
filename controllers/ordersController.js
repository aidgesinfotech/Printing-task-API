const db = require('../config/db');
const razorpayService = require('../services/razorpayService');

exports.createOrder = async (req, res) => {
  try {
    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      orderData
    } = req.body;

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing payment details'
      });
    }

    if (!orderData) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing order data'
      });
    }

    const isValid = await razorpayService.verifyPayment(razorpayPaymentId, razorpayOrderId, razorpaySignature);

    if (!isValid) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid payment signature'
      });
    }

    const orderNumber = 'ORD-' + Date.now();

    const item = orderData.items && orderData.items.length > 0 ? orderData.items[0] : {};

    // Fetch full design JSON from DB if designId is provided
    let designJson = null;
    const designId = item.designId || null;
    if (designId) {
      try {
        const [designRows] = await db.execute(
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

    const sql = `INSERT INTO orders (
      order_number, customer_id, total_amount, payment_status, order_status,
      razorpay_order_id, razorpay_payment_id, shipping_address, billing_address,
      customer_name, customer_email, customer_phone, notes,
      product_id, product_title, product_image, quantity, pack_size,
      total_items, price_per_item, total_price, variations, design_files,
      design_id, design_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const params = [
      orderNumber,
      orderData.customerId || null,
      orderData.totalAmount || 0,
      true,
      1,
      razorpayOrderId,
      razorpayPaymentId,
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
      designJson
    ];

    const [result] = await db.execute(sql, params);

    res.json({
      status: 'success',
      message: 'Order created successfully',
      data: {
        id: result.insertId,
        orderNumber
      }
    });
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to create order'
    });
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

    if (order_status !== undefined && order_status !== null && order_status !== '') {
      if (Number(order_status) === -1) {
        // Special: exclude pending (status 1)
        query += ' AND order_status != 1';
      } else {
        query += ' AND order_status = ?';
        params.push(Number(order_status));
      }
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), offset);

    const [orders] = await db.query(query, params);

    const [countResult] = await db.query(
      query.replace('SELECT *', 'SELECT COUNT(*) as total').split('ORDER BY')[0],
      params.slice(0, -2)
    );
    const total = countResult[0]?.total || 0;

    res.json({
      status: 'success',
      data: {
        orders,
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

    const [orders] = await db.execute('SELECT * FROM orders WHERE id = ?', [id]);

    if (orders.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Order not found'
      });
    }

    const order = orders[0];

    res.json({
      status: 'success',
      data: order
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

    // Get orders for customer
    const query = 'SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?';
    const [orders] = await db.query(query, [customerId, Number(limit), offset]);

    // Get total count
    const [countResult] = await db.query(
      'SELECT COUNT(*) as total FROM orders WHERE customer_id = ?',
      [customerId]
    );
    const total = countResult[0]?.total || 0;

    res.json({
      status: 'success',
      data: orders,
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

exports.updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { order_status } = req.body;

    if (!order_status) {
      return res.status(400).json({
        status: 'error',
        message: 'Order status is required'
      });
    }

    await db.execute('UPDATE orders SET order_status = ? WHERE id = ?', [order_status, id]);

    res.json({
      status: 'success',
      message: 'Order status updated successfully'
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update order status'
    });
  }
};
