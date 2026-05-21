const db = require('../config/db');

const Bookings = {
  create: async (data) => {
    const sql = `INSERT INTO bookings (
      hoardingId, customerId, name, company, address, city, state, country, pincode,
      phone, email, notes, totalDays, amount, base_amount, extras_amount, selected_extras,
      price_per_day, design_files, paymentStatus, startDate, endDate,
      razorpayOrderId, razorpayPaymentId, razorpaySignature, razorpayInvoiceUrl,
      wallet_amount_paid, gateway_amount_paid, payment_method,
      coupon_id, coupon_code, coupon_discount_amount
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;

    const params = [
      data.hoardingId,
      data.customerId || null,
      data.name,
      data.company || null,
      data.address || null,
      data.city || null,
      data.state || null,
      data.country || null,
      data.pincode || null,
      data.phone || null,
      data.email || null,
      data.notes || null,
      data.totalDays || 0,
      data.amount || 0,
      data.baseAmount || data.amount || 0,
      data.extrasAmount || 0,
      data.selectedExtras ? JSON.stringify(data.selectedExtras) : null,
      data.pricePerDay || 0,
      data.designFiles ? JSON.stringify(data.designFiles) : null,
      data.paymentStatus || 'Pending',
      data.startDate,
      data.endDate,
      data.razorpayOrderId || null,
      data.razorpayPaymentId || null,
      data.razorpaySignature || null,
      data.razorpayInvoiceUrl || null,
      data.walletAmountPaid || 0,
      data.gatewayAmountPaid || 0,
      data.paymentMethod || null,
      data.couponId || null,
      data.couponCode || null,
      data.couponDiscountAmount || 0
    ];

    const executor = data.executor || db;
    const [result] = await executor.execute(sql, params);
    return { status: 'success', data: { id: result.insertId } };
  },

  getById: async (id) => {
    const [rows] = await db.execute('SELECT * FROM bookings WHERE id = ?', [id]);
    return { status: 'success', data: rows[0] };
  },

  getAll: async ({ page = 1, limit = 10, search = '', status = '', hoardingId = '', startDate = '', endDate = '', customerId = '' }) => {
    const offset = (Number(page) - 1) * Number(limit);

    let query = `SELECT b.*, h.name as hoarding_name, h.thumbnail as hoarding_thumbnail,
                        h.location as hoarding_location, h.city as hoarding_city,
                        h.state as hoarding_state, h.size as hoarding_size
                 FROM bookings b
                 LEFT JOIN hoardings h ON b.hoardingId = h.id
                 WHERE 1=1`;
    const params = [];

    if (customerId) {
      query += ' AND b.customerId = ?';
      params.push(customerId);
    }

    if (hoardingId) {
      query += ' AND b.hoardingId = ?';
      params.push(hoardingId);
    }

    if (status) {
      query += ' AND b.paymentStatus = ?';
      params.push(status);
    }

    if (startDate) {
      query += ' AND b.startDate >= ?';
      params.push(startDate);
    }

    if (endDate) {
      query += ' AND b.endDate <= ?';
      params.push(endDate);
    }

    if (search) {
      query += ' AND (b.name LIKE ? OR b.email LIKE ? OR b.phone LIKE ? OR b.company LIKE ? OR b.city LIKE ? OR b.state LIKE ? OR h.name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY b.created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), offset);

    const [rows] = await db.query(query, params);

    // Count query
    let countQuery = `SELECT COUNT(*) as total FROM bookings b LEFT JOIN hoardings h ON b.hoardingId = h.id WHERE 1=1`;
    const countParams = [];

    if (customerId) { countQuery += ' AND b.customerId = ?'; countParams.push(customerId); }
    if (hoardingId) { countQuery += ' AND b.hoardingId = ?'; countParams.push(hoardingId); }
    if (status)     { countQuery += ' AND b.paymentStatus = ?'; countParams.push(status); }
    if (startDate)  { countQuery += ' AND b.startDate >= ?'; countParams.push(startDate); }
    if (endDate)    { countQuery += ' AND b.endDate <= ?'; countParams.push(endDate); }
    if (search) {
      countQuery += ' AND (b.name LIKE ? OR b.email LIKE ? OR b.phone LIKE ? OR b.company LIKE ? OR b.city LIKE ? OR b.state LIKE ? OR h.name LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [countRows] = await db.query(countQuery, countParams);
    const total = countRows[0]?.total || 0;

    return {
      status: 'success',
      data: rows,
      pagination: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) }
    };
  },

  update: async (id, data) => {
    const allowed = [
      'hoardingId', 'customerId', 'name', 'company', 'address', 'city', 'state', 'country',
      'pincode', 'phone', 'email', 'notes', 'totalDays', 'amount', 'paymentStatus',
      'startDate', 'endDate', 'razorpayOrderId', 'razorpayPaymentId', 'razorpaySignature', 'razorpayInvoiceUrl'
    ];

    const fields = [];
    const params = [];

    for (const key of allowed) {
      if (data[key] !== undefined) {
        fields.push(`${key} = ?`);
        params.push(data[key]);
      }
    }

    if (!fields.length) {
      return { status: 'success', data: { affectedRows: 0 } };
    }

    const sql = `UPDATE bookings SET ${fields.join(', ')} WHERE id = ?`;
    params.push(id);

    const [result] = await db.execute(sql, params);
    return { status: 'success', data: result };
  },

  delete: async (id) => {
    const [result] = await db.execute('DELETE FROM bookings WHERE id = ?', [id]);
    return { status: 'success', data: result };
  },

  updateStatus: async (id, paymentStatus) => {
    const [result] = await db.execute('UPDATE bookings SET paymentStatus = ? WHERE id = ?', [paymentStatus, id]);
    return { status: 'success', data: result };
  }
};

module.exports = Bookings;
