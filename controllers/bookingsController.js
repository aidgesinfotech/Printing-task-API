const Bookings = require('../models/bookingsModel');
const db = require('../config/db');
const {
  resolvePaymentSplit,
  debitWalletForPayment,
  roundMoney
} = require('../services/walletPaymentService');
const { validateCouponInTransaction, recordCouponUse } = require('../services/couponService');
const { verifyRazorpayGatewayPayment } = require('../services/paymentCompletionHelper');

function isValidDateString(val) {
  const d = new Date(val);
  return !Number.isNaN(d.getTime());
}

exports.getAllBookings = async (req, res) => {
  try {
    const { search = '', page = 1, limit = 10, status = '', hoardingId = '', startDate = '', endDate = '', includeTotalRevenue = false } = req.query;

    const results = await Bookings.getAll({
      search,
      page: Number(page),
      limit: Number(limit),
      status,
      hoardingId,
      startDate,
      endDate
    });

    // Calculate total revenue if requested
    if (includeTotalRevenue === 'true') {
      const allBookings = await Bookings.getAll({
        search,
        page: 1,
        limit: 10000,
        status,
        hoardingId: hoardingId || undefined,
        startDate,
        endDate
      });
      const totalRevenue = allBookings.data.reduce((sum, booking) => sum + (parseFloat(booking.amount) || 0), 0);
      results.totalRevenue = totalRevenue;
    }

    return res.status(200).json(results);
  } catch (err) {
    console.error('Error fetching bookings:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getBookingById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await Bookings.getById(id);

    if (!result.data) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    return res.status(200).json(result);
  } catch (err) {
    console.error('Error fetching booking:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.createBooking = async (req, res) => {
  let conn = null;
  let tx = false;
  try {
    const body = req.body;
    const {
      hoardingId,
      customerId,
      name,
      company,
      address,
      city,
      state,
      country,
      pincode,
      phone,
      email,
      notes,
      totalDays,
      amount,
      paymentStatus,
      startDate,
      endDate,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      baseAmount,
      extrasAmount,
      pricePerDay,
      selectedExtras,
      designFiles,
      walletAmount: walletAmountBody,
      couponCode
    } = body;

    if (!hoardingId || !name || !startDate || !endDate) {
      return res.status(400).json({ error: 'hoardingId, name, startDate and endDate are required' });
    }

    if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
      return res.status(400).json({ error: 'Invalid startDate or endDate' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      return res.status(400).json({ error: 'endDate must be greater than or equal to startDate' });
    }

    const [hRows] = await db.execute('SELECT id, price FROM hoardings WHERE id = ?', [hoardingId]);
    if (!hRows || hRows.length === 0) {
      return res.status(400).json({ error: 'Invalid hoardingId' });
    }

    const diffTime = end.getTime() - start.getTime();
    const computedDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    const hoardingPrice = Number(hRows[0].price || 0);
    const computedAmount = computedDays * hoardingPrice;

    const finalTotalDays = totalDays ? Number(totalDays) : computedDays;
    const finalAmount = roundMoney(amount ? Number(amount) : computedAmount);

    if (finalTotalDays < 1) {
      return res.status(400).json({ error: 'totalDays must be at least 1' });
    }

    const custId = customerId ? Number(customerId) : null;
    const isPaidRequest =
      String(paymentStatus || '').toLowerCase() === 'paid' ||
      !!razorpayPaymentId ||
      (walletAmountBody !== undefined && walletAmountBody !== null);

    let split = {
      walletAmount: 0,
      gatewayAmount: finalAmount,
      paymentMethod: 'razorpay'
    };

    let payableForBooking = finalAmount;
    let couponMeta = null;

    if (isPaidRequest && custId) {
      conn = await db.getConnection();
      await conn.beginTransaction();
      tx = true;

      if (couponCode && String(couponCode).trim()) {
        const vr = await validateCouponInTransaction(conn, {
          rawCode: couponCode,
          requestedScope: 'hoardings',
          subtotal: finalAmount,
          customerId: custId
        });
        if (!vr.ok) {
          await conn.rollback();
          tx = false;
          return res.status(400).json({ error: vr.message });
        }
        payableForBooking = vr.payableTotal;
        couponMeta = { id: vr.coupon.id, code: vr.codeSnapshot, discount: vr.discountAmount };
      }

      split = await resolvePaymentSplit(
        {
          customerId: custId,
          totalAmount: payableForBooking,
          walletAmountRequested:
            walletAmountBody !== undefined && walletAmountBody !== null
              ? walletAmountBody
              : undefined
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
    }

    const bookingRef = `HBD-${Date.now()}`;
    const result = await Bookings.create({
      executor: conn || undefined,
      hoardingId: Number(hoardingId),
      customerId: custId,
      name,
      company,
      address,
      city,
      state,
      country,
      pincode,
      phone,
      email,
      notes,
      totalDays: finalTotalDays,
      amount: isPaidRequest && custId ? payableForBooking : finalAmount,
      baseAmount: baseAmount ?? finalAmount,
      extrasAmount: extrasAmount || 0,
      pricePerDay: pricePerDay || 0,
      selectedExtras: selectedExtras || null,
      designFiles: designFiles || null,
      paymentStatus: isPaidRequest ? 'paid' : paymentStatus || 'Pending',
      startDate,
      endDate,
      razorpayOrderId: split.gatewayAmount > 0 ? razorpayOrderId : null,
      razorpayPaymentId: split.gatewayAmount > 0 ? razorpayPaymentId : null,
      razorpaySignature: split.gatewayAmount > 0 ? razorpaySignature : null,
      walletAmountPaid: split.walletAmount,
      gatewayAmountPaid: split.gatewayAmount,
      paymentMethod: isPaidRequest ? split.paymentMethod : null,
      couponId: couponMeta ? couponMeta.id : null,
      couponCode: couponMeta ? couponMeta.code : null,
      couponDiscountAmount: couponMeta ? couponMeta.discount : 0
    });

    if (isPaidRequest && custId && couponMeta && couponMeta.discount > 0 && result?.data?.id) {
      await recordCouponUse(conn, {
        couponId: couponMeta.id,
        customerId: custId,
        entityType: 'booking',
        entityId: result.data.id,
        discountAmount: couponMeta.discount,
        codeSnapshot: couponMeta.code
      });
    }

    if (isPaidRequest && custId && split.walletAmount > 0) {
      await debitWalletForPayment(conn, {
        customerId: custId,
        amount: split.walletAmount,
        referenceLabel: bookingRef,
        orderId: result.data.id,
        reason: `Hoarding booking · ${bookingRef}`,
        notes: `₹${split.walletAmount} from wallet`
      });
    }

    if (tx) {
      await conn.commit();
      tx = false;
    }

    return res.status(201).json({
      status: 'success',
      message: 'Booking created successfully',
      data: {
        ...result.data,
        bookingId: result.data.id,
        walletAmountPaid: split.walletAmount,
        gatewayAmountPaid: split.gatewayAmount,
        paymentMethod: split.paymentMethod
      }
    });
  } catch (err) {
    if (conn && tx) {
      try {
        await conn.rollback();
      } catch (_) {}
    }
    console.error('Error creating booking:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  } finally {
    if (conn) {
      try {
        conn.release();
      } catch (_) {}
    }
  }
};

exports.updateBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await Bookings.getById(id);
    if (!existing.data) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const result = await Bookings.update(id, req.body || {});
    if (result.data?.affectedRows === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Booking updated successfully'
    });
  } catch (err) {
    console.error('Error updating booking:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.deleteBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await Bookings.getById(id);
    if (!existing.data) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    await Bookings.delete(id);
    return res.status(200).json({
      status: 'success',
      message: 'Booking deleted successfully'
    });
  } catch (err) {
    console.error('Error deleting booking:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

exports.updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentStatus } = req.body;

    if (!paymentStatus || !['Pending', 'Paid', 'Cancelled'].includes(paymentStatus)) {
      return res.status(400).json({ error: 'paymentStatus must be Pending, Paid, or Cancelled' });
    }

    const existing = await Bookings.getById(id);
    if (!existing.data) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    await Bookings.updateStatus(id, paymentStatus);
    return res.status(200).json({
      status: 'success',
      message: 'Booking status updated successfully'
    });
  } catch (err) {
    console.error('Error updating booking status:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Valid booking workflow statuses
const BOOKING_STATUSES = [
  'order_received',
  'order_confirmed',
  'designing',
  'printing',
  'out_for_mounting',
  'mounting_complete',
  'service_complete',
  'service_closed'
];

exports.updateBookingTrackingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { bookingStatus, adminNote, proofImage } = req.body;

    if (!bookingStatus || !BOOKING_STATUSES.includes(bookingStatus)) {
      return res.status(400).json({ error: 'Invalid bookingStatus. Valid: ' + BOOKING_STATUSES.join(', ') });
    }

    const existing = await Bookings.getById(id);
    if (!existing.data) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    let history = [];
    try {
      history = existing.data.status_history ? JSON.parse(existing.data.status_history) : [];
    } catch { history = []; }

    history.push({
      status: bookingStatus,
      timestamp: new Date().toISOString(),
      note: adminNote || null,
      proofImage: proofImage || null
    });

    const updates = {
      booking_status: bookingStatus,
      status_history: JSON.stringify(history),
      admin_note: adminNote || existing.data.admin_note || null
    };
    if (proofImage) updates.proof_image = proofImage;

    const fields = Object.keys(updates).map(k => `${k} = ?`).join(', ');
    const values = [...Object.values(updates), id];
    await db.query(`UPDATE bookings SET ${fields} WHERE id = ?`, values);

    return res.status(200).json({
      status: 'success',
      message: 'Tracking status updated',
      data: { bookingStatus, history }
    });
  } catch (err) {
    console.error('Error updating tracking status:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
