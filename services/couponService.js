const { roundMoney } = require('./walletPaymentService');

const VALID_SCOPES = new Set(['products', 'design_purchase', 'hoardings', 'radio', 'influencers']);

function normalizeCode(code) {
  return String(code || '').trim().toUpperCase();
}

function scopeApplies(couponAppliesTo, requestedScope) {
  const a = String(couponAppliesTo || 'all');
  if (a === 'all') return true;
  return a === requestedScope;
}

function computeDiscountAmount(coupon, subtotal) {
  const st = roundMoney(subtotal);
  let d = 0;
  if (String(coupon.discount_type) === 'percentage') {
    d = roundMoney((st * Number(coupon.discount_value || 0)) / 100);
    const cap = coupon.max_discount_amount;
    if (cap != null && Number(cap) > 0) {
      d = Math.min(d, roundMoney(Number(cap)));
    }
  } else {
    d = roundMoney(Number(coupon.discount_value || 0));
  }
  d = Math.min(d, st);
  return Math.max(0, d);
}

async function fetchCouponRow(conn, normCode, forUpdate = false) {
  const sql = forUpdate
    ? 'SELECT * FROM coupon_codes WHERE UPPER(TRIM(code)) = ? LIMIT 1 FOR UPDATE'
    : 'SELECT * FROM coupon_codes WHERE UPPER(TRIM(code)) = ? LIMIT 1';
  const [rows] = await conn.execute(sql, [normCode]);
  return rows[0] || null;
}

async function countCustomerRedemptions(conn, couponId, customerId) {
  const [[row]] = await conn.execute(
    'SELECT COUNT(*) AS c FROM coupon_redemptions WHERE coupon_id = ? AND customer_id = ?',
    [couponId, customerId]
  );
  return Number(row.c) || 0;
}

/**
 * Full validation (call inside an open transaction with FOR UPDATE when forUpdate=true).
 */
async function validateCouponInTransaction(conn, { rawCode, requestedScope, subtotal, customerId, forUpdate = true }) {
  const codeNorm = normalizeCode(rawCode);
  if (!codeNorm) {
    return { ok: false, message: 'Enter a coupon code' };
  }
  if (!VALID_SCOPES.has(String(requestedScope))) {
    return { ok: false, message: 'Invalid coupon context' };
  }

  const st = roundMoney(subtotal);
  if (st <= 0) {
    return { ok: false, message: 'Invalid order amount' };
  }

  const coupon = await fetchCouponRow(conn, codeNorm, forUpdate);
  if (!coupon || Number(coupon.is_active) !== 1) {
    return { ok: false, message: 'Invalid or inactive coupon' };
  }

  const now = new Date();
  if (coupon.valid_from) {
    const vf = new Date(coupon.valid_from);
    if (now < vf) return { ok: false, message: 'Coupon is not active yet' };
  }
  if (coupon.valid_until) {
    const vu = new Date(coupon.valid_until);
    if (now > vu) return { ok: false, message: 'Coupon has expired' };
  }

  if (!scopeApplies(coupon.applies_to, requestedScope)) {
    return { ok: false, message: 'This coupon does not apply here' };
  }

  const minOrder = roundMoney(Number(coupon.min_order_amount || 0));
  if (st < minOrder) {
    return { ok: false, message: `Minimum order value ₹${minOrder} required for this coupon` };
  }

  if (coupon.max_uses_total != null && Number(coupon.max_uses_total) > 0) {
    if (Number(coupon.uses_count || 0) >= Number(coupon.max_uses_total)) {
      return { ok: false, message: 'Coupon usage limit reached' };
    }
  }

  const custId = Number(customerId);
  if (!custId) {
    return { ok: false, message: 'Please log in to use this coupon' };
  }

  const prevUses = await countCustomerRedemptions(conn, coupon.id, custId);
  if (String(coupon.per_user_limit) === 'once' && prevUses >= 1) {
    return { ok: false, message: 'You have already used this coupon' };
  }

  const discountAmount = computeDiscountAmount(coupon, st);
  const payableTotal = roundMoney(st - discountAmount);

  return {
    ok: true,
    coupon,
    discountAmount,
    payableTotal,
    subtotal: st,
    codeSnapshot: String(coupon.code || codeNorm)
  };
}

/** Preview for UI (no row lock). */
async function validateCouponPreview(dbPool, { rawCode, requestedScope, subtotal, customerId }) {
  const conn = await dbPool.getConnection();
  try {
    await conn.beginTransaction();
    const out = await validateCouponInTransaction(conn, {
      rawCode,
      requestedScope,
      subtotal,
      customerId,
      forUpdate: true
    });
    await conn.rollback();
    return out;
  } finally {
    conn.release();
  }
}

async function recordCouponUse(conn, { couponId, customerId, entityType, entityId, discountAmount, codeSnapshot }) {
  if (!couponId || !discountAmount || discountAmount <= 0) return;
  await conn.execute(
    `INSERT INTO coupon_redemptions (coupon_id, customer_id, entity_type, entity_id, discount_amount, code_snapshot)
     VALUES (?,?,?,?,?,?)`,
    [couponId, customerId, entityType, entityId, roundMoney(discountAmount), String(codeSnapshot || '').slice(0, 64)]
  );
  await conn.execute('UPDATE coupon_codes SET uses_count = uses_count + 1 WHERE id = ?', [couponId]);
}

module.exports = {
  normalizeCode,
  VALID_SCOPES,
  scopeApplies,
  computeDiscountAmount,
  validateCouponInTransaction,
  validateCouponPreview,
  recordCouponUse
};
