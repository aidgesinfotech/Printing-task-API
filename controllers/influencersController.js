const db = require('../config/db');
const razorpayService = require('../services/razorpayService');
const { verifyRazorpayGatewayPayment } = require('../services/paymentCompletionHelper');
const {
  resolvePaymentSplit,
  debitWalletForPayment,
  roundMoney
} = require('../services/walletPaymentService');
const { validateCouponInTransaction, recordCouponUse } = require('../services/couponService');

// ── INFLUENCERS CRUD ───────────────────────────────────
function buildInfluencersWhere(query) {
  let q = ' WHERE isActive = 1';
  const p = [];
  const { search, platform, city, category, influencer_type } = query;
  if (search) {
    q += ' AND (name LIKE ? OR username LIKE ? OR category LIKE ? OR city LIKE ?)';
    p.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (platform) {
    q += ' AND platform = ?';
    p.push(platform);
  }
  if (city) {
    q += ' AND city = ?';
    p.push(city);
  }
  if (category) {
    q += ' AND category = ?';
    p.push(category);
  }
  if (influencer_type) {
    q += ' AND influencer_type = ?';
    p.push(influencer_type);
  }
  return { q, p };
}

exports.getFilterOptions = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT city, category, platform, influencer_type FROM influencers WHERE isActive = 1'
    );
    const cities = new Set();
    const categories = new Set();
    const platforms = new Set();
    const types = new Set();
    rows.forEach((r) => {
      if (r.city) cities.add(r.city);
      if (r.category) categories.add(r.category);
      if (r.platform) platforms.add(r.platform);
      if (r.influencer_type) types.add(r.influencer_type);
    });
    res.json({
      status: 'success',
      data: {
        cities: Array.from(cities).sort(),
        categories: Array.from(categories).sort(),
        platforms: Array.from(platforms).sort(),
        types: Array.from(types).sort()
      }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.getAll = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const { q: whereClause, p: whereParams } = buildInfluencersWhere(req.query);

    const [rows] = await db.query(
      `SELECT * FROM influencers${whereClause} ORDER BY followers DESC LIMIT ? OFFSET ?`,
      [...whereParams, parseInt(limit, 10), offset]
    );
    rows.forEach((r) => {
      if (r.benefits) try { r.benefits = JSON.parse(r.benefits); } catch { r.benefits = []; }
    });

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM influencers${whereClause}`,
      whereParams
    );

    res.json({
      status: 'success',
      data: rows,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total,
        totalPages: Math.ceil(total / parseInt(limit, 10)) || 0
      }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.getAllAdmin = async (req, res) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    let q = 'SELECT * FROM influencers WHERE 1=1';
    const p = [];
    if (search) { q += ' AND (name LIKE ? OR username LIKE ?)'; p.push(`%${search}%`, `%${search}%`); }
    q += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    p.push(parseInt(limit), offset);
    const [rows] = await db.query(q, p);
    rows.forEach(r => { if (r.benefits) try { r.benefits = JSON.parse(r.benefits); } catch { r.benefits = []; } });
    const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM influencers');
    res.json({ status: 'success', data: rows, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / limit) } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM influencers WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    const r = rows[0];
    if (r.benefits) try { r.benefits = JSON.parse(r.benefits); } catch { r.benefits = []; }
    res.json({ status: 'success', data: r });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.create = async (req, res) => {
  try {
    const { thumbnail, name, description, code, platform, username, category, city, state, gender, influencer_type, followers, avg_likes, avg_comments, avg_reel_plays, engagement_rate, price_per_post, price_per_reel, price_per_story, price_per_video, benefits } = req.body;
    if (!name || !code) return res.status(400).json({ error: 'name and code required' });
    const [r] = await db.query(
      `INSERT INTO influencers (thumbnail,name,description,code,platform,username,category,city,state,gender,influencer_type,followers,avg_likes,avg_comments,avg_reel_plays,engagement_rate,price_per_post,price_per_reel,price_per_story,price_per_video,benefits) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [thumbnail||null, name, description||null, code, platform||'Instagram', username||null, category||null, city||null, state||null, gender||'Male', influencer_type||'Micro', followers||0, avg_likes||0, avg_comments||0, avg_reel_plays||0, engagement_rate||0, price_per_post||0, price_per_reel||0, price_per_story||0, price_per_video||0, benefits ? JSON.stringify(benefits) : null]
    );
    res.status(201).json({ status: 'success', data: { id: r.insertId } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.update = async (req, res) => {
  try {
    const fields = ['thumbnail','name','description','code','platform','username','category','city','state','gender','influencer_type','followers','avg_likes','avg_comments','avg_reel_plays','engagement_rate','price_per_post','price_per_reel','price_per_story','price_per_video','isActive'];
    const sets = [], vals = [];
    fields.forEach(f => { if (req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
    if (req.body.benefits !== undefined) { sets.push('benefits=?'); vals.push(JSON.stringify(req.body.benefits)); }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(req.params.id);
    await db.query(`UPDATE influencers SET ${sets.join(',')} WHERE id=?`, vals);
    res.json({ status: 'success', message: 'Updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.remove = async (req, res) => {
  try {
    await db.query('DELETE FROM influencers WHERE id=?', [req.params.id]);
    res.json({ status: 'success', message: 'Deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

// ── INFLUENCER BOOKINGS ────────────────────────────────
exports.getAllBookings = async (req, res) => {
  try {
    const { search, page = 1, limit = 20, influencerId, customerId, status } = req.query;
    const offset = (page - 1) * limit;
    let q = `SELECT ib.*, inf.name as influencerName, inf.platform, inf.username, inf.thumbnail as influencerThumb FROM influencer_bookings ib LEFT JOIN influencers inf ON ib.influencerId = inf.id WHERE 1=1`;
    const p = [];
    if (influencerId) { q += ' AND ib.influencerId=?'; p.push(influencerId); }
    if (customerId)   { q += ' AND ib.customerId=?';   p.push(customerId); }
    if (status)       { q += ' AND ib.paymentStatus=?'; p.push(status); }
    if (search)       { q += ' AND (ib.name LIKE ? OR ib.email LIKE ?)'; p.push(`%${search}%`, `%${search}%`); }
    q += ' ORDER BY ib.created_at DESC LIMIT ? OFFSET ?';
    p.push(parseInt(limit), offset);
    const [rows] = await db.query(q, p);
    const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM influencer_bookings');
    res.json({ status: 'success', data: rows, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / limit) } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getBookingById = async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT ib.*, inf.name as influencerName, inf.platform, inf.username, inf.thumbnail as influencerThumb FROM influencer_bookings ib LEFT JOIN influencers inf ON ib.influencerId = inf.id WHERE ib.id=?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    const b = rows[0];
    ['brief_files', 'status_history', 'services'].forEach(f => { if (b[f]) try { b[f] = JSON.parse(b[f]); } catch { b[f] = f === 'services' ? [] : []; } });
    res.json({ status: 'success', data: b });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.createBooking = async (req, res) => {
  try {
    const { influencerId, customerId, name, company, phone, email, address, city, state, country, pincode, notes, content_type, quantity, amount, brief_files, startDate, endDate } = req.body;
    if (!influencerId || !name) return res.status(400).json({ error: 'influencerId and name required' });
    const [r] = await db.query(
      `INSERT INTO influencer_bookings (influencerId,customerId,name,company,phone,email,address,city,state,country,pincode,notes,content_type,quantity,amount,brief_files,startDate,endDate) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [influencerId, customerId||null, name, company||null, phone||null, email||null, address||null, city||null, state||null, country||null, pincode||null, notes||null, content_type||'Post', quantity||1, amount||0, brief_files ? JSON.stringify(brief_files) : null, startDate||null, endDate||null]
    );
    res.status(201).json({ status: 'success', data: { id: r.insertId } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.updateBookingStatus = async (req, res) => {
  try {
    const { paymentStatus } = req.body;
    await db.query('UPDATE influencer_bookings SET paymentStatus=? WHERE id=?', [paymentStatus, req.params.id]);
    res.json({ status: 'success', message: 'Updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.updateBookingTracking = async (req, res) => {
  try {
    const { bookingStatus, adminNote } = req.body;
    const [rows] = await db.query('SELECT status_history FROM influencer_bookings WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    let history = [];
    try { history = JSON.parse(rows[0].status_history || '[]'); } catch {}
    history.push({ status: bookingStatus, timestamp: new Date().toISOString(), note: adminNote || null });
    await db.query('UPDATE influencer_bookings SET booking_status=?, status_history=? WHERE id=?', [bookingStatus, JSON.stringify(history), req.params.id]);
    res.json({ status: 'success', data: { bookingStatus, history } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.createRazorpayOrder = async (req, res) => {
  try {
    const { amount, bookingData } = req.body;
    const receipt = `inf_${Date.now()}`;
    const order = await razorpayService.createOrder(amount, receipt, { influencerId: bookingData?.influencerId });
    res.json({ status: 'success', data: order });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.completePaidBooking = exports.verifyPayment = async (req, res) => {
  let conn = null;
  let tx = false;
  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature, bookingData, walletAmount: walletAmountBody } = req.body;
    if (!bookingData) return res.status(400).json({ error: 'Missing booking data' });

    const {
      influencerId, customerId, name, company, phone, email, address, city, state, country, pincode, notes,
      content_type, quantity, amount, brief_files, startDate, endDate, services
    } = bookingData;

    const totalGross = roundMoney(amount || 0);
    const custId = customerId ? Number(customerId) : null;
    if (!custId) return res.status(400).json({ error: 'Customer login required' });

    conn = await db.getConnection();
    await conn.beginTransaction();
    tx = true;

    let payableTotal = totalGross;
    let couponMeta = null;
    const cCode = bookingData.couponCode || bookingData.coupon_code;
    if (cCode && String(cCode).trim()) {
      const vr = await validateCouponInTransaction(conn, {
        rawCode: cCode,
        requestedScope: 'influencers',
        subtotal: totalGross,
        customerId: custId
      });
      if (!vr.ok) {
        await conn.rollback();
        tx = false;
        return res.status(400).json({ error: vr.message });
      }
      payableTotal = vr.payableTotal;
      couponMeta = { id: vr.coupon.id, code: vr.codeSnapshot, discount: vr.discountAmount };
    }

    const split = await resolvePaymentSplit(
      {
        customerId: custId,
        totalAmount: payableTotal,
        walletAmountRequested:
          walletAmountBody !== undefined && walletAmountBody !== null ? walletAmountBody : undefined
      },
      conn
    );

    try {
      await verifyRazorpayGatewayPayment(split, {
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature
      });
    } catch (payErr) {
      await conn.rollback();
      tx = false;
      return res.status(400).json({ error: payErr.message });
    }

    const bookingRef = `INF-${Date.now()}`;
    const [r] = await conn.query(
      `INSERT INTO influencer_bookings (
        influencerId,customerId,name,company,phone,email,address,city,state,country,pincode,notes,
        content_type,quantity,amount,brief_files,startDate,endDate,services,
        paymentStatus,razorpayOrderId,razorpayPaymentId,razorpaySignature,
        wallet_amount_paid,gateway_amount_paid,payment_method,
        coupon_id,coupon_code,coupon_discount_amount
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'Paid',?,?,?,?,?,?,?,?,?)`,
      [
        influencerId, custId, name, company || null, phone || null, email || null, address || null,
        city || null, state || null, country || null, pincode || null, notes || null,
        content_type || 'Post', quantity || 1, payableTotal,
        brief_files ? JSON.stringify(brief_files) : null,
        startDate || null, endDate || null,
        services ? (typeof services === 'string' ? services : JSON.stringify(services)) : null,
        split.gatewayAmount > 0 ? razorpayOrderId : null,
        split.gatewayAmount > 0 ? razorpayPaymentId : null,
        split.gatewayAmount > 0 ? razorpaySignature : null,
        split.walletAmount, split.gatewayAmount, split.paymentMethod,
        couponMeta ? couponMeta.id : null,
        couponMeta ? couponMeta.code : null,
        couponMeta ? couponMeta.discount : 0
      ]
    );

    if (couponMeta && couponMeta.discount > 0) {
      await recordCouponUse(conn, {
        couponId: couponMeta.id,
        customerId: custId,
        entityType: 'influencer_booking',
        entityId: r.insertId,
        discountAmount: couponMeta.discount,
        codeSnapshot: couponMeta.code
      });
    }

    if (split.walletAmount > 0) {
      await debitWalletForPayment(conn, {
        customerId: custId,
        amount: split.walletAmount,
        referenceLabel: bookingRef,
        orderId: r.insertId,
        reason: `Influencer booking · ${bookingRef}`,
        notes: `₹${split.walletAmount} from wallet`
      });
    }

    await conn.commit();
    tx = false;
    res.json({
      status: 'success',
      data: {
        id: r.insertId,
        walletAmountPaid: split.walletAmount,
        gatewayAmountPaid: split.gatewayAmount,
        paymentMethod: split.paymentMethod
      }
    });
  } catch (e) {
    if (conn && tx) {
      try { await conn.rollback(); } catch (_) {}
    }
    res.status(500).json({ error: e.message });
  } finally {
    if (conn) {
      try { conn.release(); } catch (_) {}
    }
  }
};
