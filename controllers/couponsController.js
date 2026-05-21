const db = require('../config/db');
const { normalizeCode, validateCouponPreview } = require('../services/couponService');

function assertAdmin(req) {
  const t = req.userDetails?.userType;
  return t === 'Admin' || t === 'Super Admin';
}

exports.validateForCustomer = async (req, res) => {
  try {
    if (req.userDetails?.userType !== 'Customer') {
      return res.status(403).json({ status: 'error', message: 'Customer login required' });
    }
    const { code, scope, subtotal } = req.body;
    const customerId = req.userDetails.data.id;
    const result = await validateCouponPreview(db, {
      rawCode: code,
      requestedScope: scope,
      subtotal: Number(subtotal),
      customerId
    });
    if (!result.ok) {
      return res.status(400).json({ status: 'error', message: result.message });
    }
    return res.json({
      status: 'success',
      data: {
        discountAmount: result.discountAmount,
        payableTotal: result.payableTotal,
        subtotal: result.subtotal,
        couponCode: result.codeSnapshot
      }
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ status: 'error', message: e.message });
  }
};

exports.list = async (req, res) => {
  try {
    if (!assertAdmin(req)) return res.status(403).json({ error: 'Forbidden' });
    const { page = 1, limit = 50, search = '' } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    let q = 'SELECT * FROM coupon_codes WHERE 1=1';
    const p = [];
    if (search) {
      q += ' AND (title LIKE ? OR code LIKE ?)';
      p.push(`%${search}%`, `%${search}%`);
    }
    q += ' ORDER BY id DESC LIMIT ? OFFSET ?';
    p.push(Number(limit), offset);
    const [rows] = await db.execute(q, p);
    let total = 0;
    if (search) {
      const [[r]] = await db.execute(
        'SELECT COUNT(*) AS total FROM coupon_codes WHERE title LIKE ? OR code LIKE ?',
        [`%${search}%`, `%${search}%`]
      );
      total = r.total;
    } else {
      const [[r]] = await db.execute('SELECT COUNT(*) AS total FROM coupon_codes');
      total = r.total;
    }
    res.json({ status: 'success', data: rows, pagination: { page: Number(page), limit: Number(limit), total } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.getById = async (req, res) => {
  try {
    if (!assertAdmin(req)) return res.status(403).json({ error: 'Forbidden' });
    const [rows] = await db.execute('SELECT * FROM coupon_codes WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json({ status: 'success', data: rows[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.create = async (req, res) => {
  try {
    if (!assertAdmin(req)) return res.status(403).json({ error: 'Forbidden' });
    const {
      title,
      code,
      discount_type,
      discount_value,
      applies_to,
      per_user_limit,
      max_uses_total,
      min_order_amount,
      max_discount_amount,
      valid_from,
      valid_until,
      is_active = 1
    } = req.body;
    if (!title || !code) return res.status(400).json({ error: 'title and code are required' });
    const norm = normalizeCode(code);
    const [dup] = await db.execute('SELECT id FROM coupon_codes WHERE UPPER(TRIM(code))=?', [norm]);
    if (dup.length) return res.status(400).json({ error: 'Coupon code already exists' });

    const [r] = await db.execute(
      `INSERT INTO coupon_codes (
        title, code, discount_type, discount_value, applies_to, per_user_limit, max_uses_total,
        min_order_amount, max_discount_amount, valid_from, valid_until, is_active
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        title,
        norm,
        discount_type === 'flat' ? 'flat' : 'percentage',
        Number(discount_value) || 0,
        applies_to || 'all',
        per_user_limit === 'unlimited' ? 'unlimited' : 'once',
        max_uses_total === '' || max_uses_total == null ? null : Number(max_uses_total),
        Number(min_order_amount) || 0,
        max_discount_amount === '' || max_discount_amount == null ? null : Number(max_discount_amount),
        valid_from || null,
        valid_until || null,
        is_active ? 1 : 0
      ]
    );
    res.status(201).json({ status: 'success', data: { id: r.insertId } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.update = async (req, res) => {
  try {
    if (!assertAdmin(req)) return res.status(403).json({ error: 'Forbidden' });
    const id = req.params.id;
    const [existing] = await db.execute('SELECT id FROM coupon_codes WHERE id=?', [id]);
    if (!existing.length) return res.status(404).json({ error: 'Not found' });

    const body = req.body;
    const fields = [];
    const vals = [];

    if (body.title !== undefined) {
      fields.push('title=?');
      vals.push(body.title);
    }
    if (body.code !== undefined) {
      const norm = normalizeCode(body.code);
      const [dup] = await db.execute('SELECT id FROM coupon_codes WHERE UPPER(TRIM(code))=? AND id<>?', [norm, id]);
      if (dup.length) return res.status(400).json({ error: 'Coupon code already in use' });
      fields.push('code=?');
      vals.push(normalizeCode(body.code));
    }
    if (body.discount_type !== undefined) {
      fields.push('discount_type=?');
      vals.push(body.discount_type === 'flat' ? 'flat' : 'percentage');
    }
    if (body.discount_value !== undefined) {
      fields.push('discount_value=?');
      vals.push(Number(body.discount_value) || 0);
    }
    if (body.applies_to !== undefined) {
      fields.push('applies_to=?');
      vals.push(body.applies_to);
    }
    if (body.per_user_limit !== undefined) {
      fields.push('per_user_limit=?');
      vals.push(body.per_user_limit === 'unlimited' ? 'unlimited' : 'once');
    }
    if (body.max_uses_total !== undefined) {
      fields.push('max_uses_total=?');
      vals.push(body.max_uses_total === '' || body.max_uses_total == null ? null : Number(body.max_uses_total));
    }
    if (body.min_order_amount !== undefined) {
      fields.push('min_order_amount=?');
      vals.push(Number(body.min_order_amount) || 0);
    }
    if (body.max_discount_amount !== undefined) {
      fields.push('max_discount_amount=?');
      vals.push(
        body.max_discount_amount === '' || body.max_discount_amount == null ? null : Number(body.max_discount_amount)
      );
    }
    if (body.valid_from !== undefined) {
      fields.push('valid_from=?');
      vals.push(body.valid_from || null);
    }
    if (body.valid_until !== undefined) {
      fields.push('valid_until=?');
      vals.push(body.valid_until || null);
    }
    if (body.is_active !== undefined) {
      fields.push('is_active=?');
      vals.push(body.is_active ? 1 : 0);
    }

    if (!fields.length) return res.status(400).json({ error: 'Nothing to update' });
    vals.push(id);
    await db.execute(`UPDATE coupon_codes SET ${fields.join(', ')} WHERE id=?`, vals);
    res.json({ status: 'success' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

exports.remove = async (req, res) => {
  try {
    if (!assertAdmin(req)) return res.status(403).json({ error: 'Forbidden' });
    await db.execute('DELETE FROM coupon_codes WHERE id=?', [req.params.id]);
    res.json({ status: 'success' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
