const db = require('../config/db');
const razorpayService = require('../services/razorpayService');
const { verifyRazorpayGatewayPayment } = require('../services/paymentCompletionHelper');
const {
  resolvePaymentSplit,
  debitWalletForPayment,
  roundMoney
} = require('../services/walletPaymentService');
const { validateCouponInTransaction, recordCouponUse } = require('../services/couponService');

// ── RADIO ADS CRUD ─────────────────────────────────────
function buildRadioAdsWhere(query, baseActive = true) {
  let q = baseActive ? ' WHERE isActive = 1' : ' WHERE 1=1';
  const p = [];
  const { search, city, state, language, station, stations } = query;

  if (search) {
    q += ' AND (name LIKE ? OR station_name LIKE ? OR city LIKE ?)';
    p.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (city) {
    q += ' AND city = ?';
    p.push(city);
  }
  if (state) {
    q += ' AND state = ?';
    p.push(state);
  }
  if (language) {
    q += ' AND language = ?';
    p.push(language);
  }
  if (station) {
    q += ' AND station_name = ?';
    p.push(station);
  }
  if (stations) {
    const list = String(stations)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length) {
      q += ` AND station_name IN (${list.map(() => '?').join(',')})`;
      p.push(...list);
    }
  }
  return { q, p };
}

exports.getFilterOptions = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT city, station_name, language FROM radio_ads WHERE isActive = 1`
    );
    const cities = new Set();
    const stations = new Set();
    const languages = new Set();
    rows.forEach((r) => {
      if (r.city) cities.add(r.city);
      if (r.station_name) stations.add(r.station_name);
      if (r.language) languages.add(r.language);
    });
    res.json({
      status: 'success',
      data: {
        cities: Array.from(cities).sort(),
        stations: Array.from(stations).sort(),
        languages: Array.from(languages).sort()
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
    const { q: whereClause, p: whereParams } = buildRadioAdsWhere(req.query, true);

    const [rows] = await db.query(
      `SELECT * FROM radio_ads${whereClause} ORDER BY reach DESC, listeners_per_day DESC, created_at DESC LIMIT ? OFFSET ?`,
      [...whereParams, parseInt(limit, 10), offset]
    );
    rows.forEach((r) => {
      if (r.benefits) {
        try {
          r.benefits = JSON.parse(r.benefits);
        } catch {
          r.benefits = [];
        }
      }
    });

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM radio_ads${whereClause}`,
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
    let q = 'SELECT * FROM radio_ads WHERE 1=1';
    const p = [];
    if (search) { q += ' AND (name LIKE ? OR station_name LIKE ?)'; p.push(`%${search}%`, `%${search}%`); }
    q += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    p.push(parseInt(limit), offset);
    const [rows] = await db.query(q, p);
    rows.forEach(r => { if (r.benefits) try { r.benefits = JSON.parse(r.benefits); } catch { r.benefits = []; } });
    const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM radio_ads');
    res.json({ status: 'success', data: rows, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / limit) } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM radio_ads WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    const r = rows[0];
    if (r.benefits) try { r.benefits = JSON.parse(r.benefits); } catch { r.benefits = []; }
    res.json({ status: 'success', data: r });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.create = async (req, res) => {
  try {
    const { thumbnail, name, description, code, station_name, city, state, frequency, language, ad_type, duration_seconds, price_per_second, min_billing, prime_time_rate, normal_time_rate, reach, listeners_per_day, city_rank, benefits } = req.body;
    if (!name || !code || !station_name) return res.status(400).json({ error: 'name, code, station_name required' });
    const [r] = await db.query(
      `INSERT INTO radio_ads (thumbnail,name,description,code,station_name,city,state,frequency,language,ad_type,duration_seconds,price_per_second,min_billing,prime_time_rate,normal_time_rate,reach,listeners_per_day,city_rank,benefits) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [thumbnail||null, name, description||null, code, station_name, city||null, state||null, frequency||null, language||null, ad_type||'Spot Ad', duration_seconds||30, price_per_second||0, min_billing||0, prime_time_rate||0, normal_time_rate||0, reach||0, listeners_per_day||0, city_rank != null && city_rank !== '' ? parseInt(city_rank, 10) : null, benefits ? JSON.stringify(benefits) : null]
    );
    res.status(201).json({ status: 'success', data: { id: r.insertId } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.update = async (req, res) => {
  try {
    const fields = ['thumbnail','name','description','code','station_name','city','state','frequency','language','ad_type','duration_seconds','price_per_second','min_billing','prime_time_rate','normal_time_rate','reach','listeners_per_day','city_rank','isActive'];
    const sets = [], vals = [];
    fields.forEach(f => { if (req.body[f] !== undefined) { sets.push(`${f}=?`); vals.push(req.body[f]); } });
    if (req.body.benefits !== undefined) { sets.push('benefits=?'); vals.push(JSON.stringify(req.body.benefits)); }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(req.params.id);
    await db.query(`UPDATE radio_ads SET ${sets.join(',')} WHERE id=?`, vals);
    res.json({ status: 'success', message: 'Updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.remove = async (req, res) => {
  try {
    await db.query('DELETE FROM radio_ads WHERE id=?', [req.params.id]);
    res.json({ status: 'success', message: 'Deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

// ── RADIO AD BOOKINGS ──────────────────────────────────
exports.getAllBookings = async (req, res) => {
  try {
    const { search, page = 1, limit = 20, radioAdId, customerId, status } = req.query;
    const offset = (page - 1) * limit;
    let q = `SELECT rb.*, ra.name as radioAdName, ra.station_name FROM radio_ad_bookings rb LEFT JOIN radio_ads ra ON rb.radioAdId = ra.id WHERE 1=1`;
    const p = [];
    if (radioAdId)  { q += ' AND rb.radioAdId=?';    p.push(radioAdId); }
    if (customerId) { q += ' AND rb.customerId=?';   p.push(customerId); }
    if (status)     { q += ' AND rb.paymentStatus=?'; p.push(status); }
    if (search)     { q += ' AND (rb.name LIKE ? OR rb.email LIKE ? OR rb.phone LIKE ?)'; p.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    q += ' ORDER BY rb.created_at DESC LIMIT ? OFFSET ?';
    p.push(parseInt(limit), offset);
    const [rows] = await db.query(q, p);
    const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM radio_ad_bookings');
    res.json({ status: 'success', data: rows, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / limit) } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.getBookingById = async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT rb.*, ra.name as radioAdName, ra.station_name, ra.city as radioCity FROM radio_ad_bookings rb LEFT JOIN radio_ads ra ON rb.radioAdId = ra.id WHERE rb.id=?`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    const b = rows[0];
    ['script_files','audio_files','status_history'].forEach(f => { if (b[f]) try { b[f] = JSON.parse(b[f]); } catch { b[f] = []; } });
    res.json({ status: 'success', data: b });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.createBooking = async (req, res) => {
  try {
    const { radioAdId, customerId, name, company, phone, email, address, city, state, country, pincode, notes, ad_type, duration_seconds, total_spots, amount, script_files, audio_files, startDate, endDate } = req.body;
    if (!radioAdId || !name) return res.status(400).json({ error: 'radioAdId and name required' });
    const [r] = await db.query(
      `INSERT INTO radio_ad_bookings (radioAdId,customerId,name,company,phone,email,address,city,state,country,pincode,notes,ad_type,duration_seconds,total_spots,amount,script_files,audio_files,startDate,endDate) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [radioAdId, customerId||null, name, company||null, phone||null, email||null, address||null, city||null, state||null, country||null, pincode||null, notes||null, ad_type||null, duration_seconds||30, total_spots||1, amount||0, script_files ? JSON.stringify(script_files) : null, audio_files ? JSON.stringify(audio_files) : null, startDate||null, endDate||null]
    );
    res.status(201).json({ status: 'success', data: { id: r.insertId } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.updateBookingStatus = async (req, res) => {
  try {
    const { paymentStatus } = req.body;
    await db.query('UPDATE radio_ad_bookings SET paymentStatus=? WHERE id=?', [paymentStatus, req.params.id]);
    res.json({ status: 'success', message: 'Updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

exports.updateBookingTracking = async (req, res) => {
  try {
    const { bookingStatus, adminNote } = req.body;
    const [rows] = await db.query('SELECT status_history FROM radio_ad_bookings WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    let history = [];
    try { history = JSON.parse(rows[0].status_history || '[]'); } catch {}
    history.push({ status: bookingStatus, timestamp: new Date().toISOString(), note: adminNote || null });
    await db.query('UPDATE radio_ad_bookings SET booking_status=?, status_history=? WHERE id=?', [bookingStatus, JSON.stringify(history), req.params.id]);
    res.json({ status: 'success', data: { bookingStatus, history } });
  } catch(e) { res.status(500).json({ error: e.message }); }
};

// Razorpay
exports.createRazorpayOrder = async (req, res) => {
  try {
    const { amount, bookingData } = req.body;
    const receipt = `rad_${Date.now()}`;
    const order = await razorpayService.createOrder(amount, receipt, { radioAdId: bookingData?.radioAdId });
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
      radioAdId, customerId, name, company, phone, email, address, city, state, country, pincode, notes,
      ad_type, duration_seconds, total_spots, amount, script_files, audio_files, startDate, endDate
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
        requestedScope: 'radio',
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

    const bookingRef = `RAD-${Date.now()}`;
    const [r] = await conn.query(
      `INSERT INTO radio_ad_bookings (
        radioAdId,customerId,name,company,phone,email,address,city,state,country,pincode,notes,
        ad_type,duration_seconds,total_spots,amount,script_files,audio_files,startDate,endDate,
        paymentStatus,razorpayOrderId,razorpayPaymentId,razorpaySignature,
        wallet_amount_paid,gateway_amount_paid,payment_method,
        coupon_id,coupon_code,coupon_discount_amount
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'Paid',?,?,?,?,?,?,?,?,?)`,
      [
        radioAdId, custId, name, company || null, phone || null, email || null, address || null,
        city || null, state || null, country || null, pincode || null, notes || null,
        ad_type || null, duration_seconds || 30, total_spots || 1, payableTotal,
        script_files ? JSON.stringify(script_files) : null,
        audio_files ? JSON.stringify(audio_files) : null,
        startDate || null, endDate || null,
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
        entityType: 'radio_booking',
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
        reason: `Radio ad booking · ${bookingRef}`,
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
