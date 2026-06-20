const db = require('../config/db');

const TABLE = 'design_studio_designs';
let tableColumnsReady = false;

function safeJsonStringify(value) {
  try {
    return JSON.stringify(value ?? null);
  } catch {
    return JSON.stringify(null);
  }
}

async function ensureTableColumns() {
  if (tableColumnsReady) return;
  const [cols] = await db.execute(`SHOW COLUMNS FROM ${TABLE}`);
  const names = (cols || []).map((c) => c.Field);
  if (!names.includes('studio_mode')) {
    await db.execute(
      `ALTER TABLE ${TABLE} ADD COLUMN studio_mode VARCHAR(16) NULL DEFAULT 'image' AFTER categoryId`
    );
  }
  if (!names.includes('pages_json')) {
    await db.execute(`ALTER TABLE ${TABLE} ADD COLUMN pages_json LONGTEXT NULL AFTER elementsJson`);
  }
  if (!names.includes('is_booked')) {
    await db.execute(
      `ALTER TABLE ${TABLE} ADD COLUMN is_booked TINYINT(1) NOT NULL DEFAULT 0 AFTER version`
    );
  }
  if (!names.includes('booked_at')) {
    await db.execute(
      `ALTER TABLE ${TABLE} ADD COLUMN booked_at TIMESTAMP NULL DEFAULT NULL AFTER is_booked`
    );
  }
  if (!names.includes('booked_order_id')) {
    await db.execute(
      `ALTER TABLE ${TABLE} ADD COLUMN booked_order_id INT NULL DEFAULT NULL AFTER booked_at`
    );
  }
  if (!names.includes('source_product_id')) {
    await db.execute(
      `ALTER TABLE ${TABLE} ADD COLUMN source_product_id INT NULL DEFAULT NULL AFTER booked_order_id`
    );
  }
  if (!names.includes('source_product_image')) {
    await db.execute(
      `ALTER TABLE ${TABLE} ADD COLUMN source_product_image VARCHAR(512) NULL DEFAULT NULL AFTER source_product_id`
    );
  }
  if (!names.includes('source_context_json')) {
    await db.execute(
      `ALTER TABLE ${TABLE} ADD COLUMN source_context_json LONGTEXT NULL DEFAULT NULL AFTER source_product_image`
    );
  }
  tableColumnsReady = true;
}

const designs = {
  create: async (payload) => {
    await ensureTableColumns();
    const {
      customerId,
      name,
      categoryId,
      widthPx,
      heightPx,
      bleedPx = 12,
      safeMarginPx = 20,
      backgroundColor = '#ffffff',
      backgroundImage = null,
      elements = [],
      pages = null,
      version = 1,
      studioMode = 'image',
      sourceProductId = null,
      sourceProductImage = null,
      sourceContext = null
    } = payload;

    const elementsJson = safeJsonStringify(elements);
    const pagesJson = pages ? safeJsonStringify(pages) : null;
    const mode = ['image', 'video', 'audio'].includes(String(studioMode)) ? String(studioMode) : 'image';

    const sql = `INSERT INTO ${TABLE}
      (customerId, name, categoryId, studio_mode, widthPx, heightPx, bleedPx, safeMarginPx, backgroundColor, backgroundImage, elementsJson, pages_json, version, source_product_id, source_product_image, source_context_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`;

    const params = [
      customerId,
      name,
      categoryId ?? null,
      mode,
      widthPx,
      heightPx,
      bleedPx,
      safeMarginPx,
      backgroundColor,
      backgroundImage,
      elementsJson,
      pagesJson,
      version,
      sourceProductId ?? null,
      sourceProductImage ?? null,
      sourceContext ? safeJsonStringify(sourceContext) : null
    ];

    const [result] = await db.execute(sql, params);
    return result;
  },

  updateById: async (id, customerId, payload) => {
    await ensureTableColumns();
    const existing = await db.execute(
      `SELECT is_booked FROM ${TABLE} WHERE id = ? AND customerId = ? LIMIT 1`,
      [id, customerId]
    );
    const row = existing[0]?.[0];
    if (row?.is_booked) {
      return { affectedRows: 0, booked: true };
    }

    const {
      name,
      categoryId,
      widthPx,
      heightPx,
      bleedPx,
      safeMarginPx,
      backgroundColor,
      backgroundImage,
      elements,
      version,
      studioMode,
      sourceProductId,
      sourceProductImage,
      sourceContext
    } = payload;

    const updates = [];
    const params = [];

    if (name !== undefined) {
      updates.push('name = ?');
      params.push(name);
    }
    if (categoryId !== undefined) {
      updates.push('categoryId = ?');
      params.push(categoryId ?? null);
    }
    if (studioMode !== undefined) {
      const mode = ['image', 'video', 'audio'].includes(String(studioMode)) ? String(studioMode) : 'image';
      updates.push('studio_mode = ?');
      params.push(mode);
    }
    if (widthPx !== undefined) {
      updates.push('widthPx = ?');
      params.push(widthPx);
    }
    if (heightPx !== undefined) {
      updates.push('heightPx = ?');
      params.push(heightPx);
    }
    if (bleedPx !== undefined) {
      updates.push('bleedPx = ?');
      params.push(bleedPx);
    }
    if (safeMarginPx !== undefined) {
      updates.push('safeMarginPx = ?');
      params.push(safeMarginPx);
    }
    if (backgroundColor !== undefined) {
      updates.push('backgroundColor = ?');
      params.push(backgroundColor);
    }
    if (backgroundImage !== undefined) {
      updates.push('backgroundImage = ?');
      params.push(backgroundImage);
    }
    if (elements !== undefined) {
      updates.push('elementsJson = ?');
      params.push(safeJsonStringify(elements));
    }
    if (payload.pages !== undefined) {
      updates.push('pages_json = ?');
      params.push(payload.pages ? safeJsonStringify(payload.pages) : null);
    }
    if (version !== undefined) {
      updates.push('version = ?');
      params.push(version);
    }
    if (sourceProductId !== undefined) {
      updates.push('source_product_id = ?');
      params.push(sourceProductId ?? null);
    }
    if (sourceProductImage !== undefined) {
      updates.push('source_product_image = ?');
      params.push(sourceProductImage ?? null);
    }
    if (sourceContext !== undefined) {
      updates.push('source_context_json = ?');
      params.push(sourceContext ? safeJsonStringify(sourceContext) : null);
    }

    if (updates.length === 0) {
      return { affectedRows: 0 };
    }

    params.push(id, customerId);
    const [result] = await db.execute(
      `UPDATE ${TABLE} SET ${updates.join(', ')} WHERE id = ? AND customerId = ?`,
      params
    );
    return result;
  },

  getById: async (id, customerId) => {
    await ensureTableColumns();
    const [rows] = await db.execute(
      `SELECT * FROM ${TABLE} WHERE id = ? AND customerId = ? LIMIT 1`,
      [id, customerId]
    );
    return rows?.[0] ?? null;
  },

  listByCustomer: async (customerId, options = {}) => {
    await ensureTableColumns();
    const { page = 1, limit = 20, search, categoryId } = options;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE customerId = ?';
    const params = [customerId];

    if (categoryId) {
      whereClause += ' AND categoryId = ?';
      params.push(categoryId);
    }

    if (options.mediaType && options.mediaType !== 'all') {
      whereClause += ' AND studio_mode = ?';
      params.push(options.mediaType);
    }

    if (search) {
      whereClause += ' AND name LIKE ?';
      params.push(`%${search}%`);
    }

    // Get total count
    const [countRows] = await db.execute(
      `SELECT COUNT(*) as total FROM ${TABLE} ${whereClause}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // Get paginated data
    const [rows] = await db.execute(
      `SELECT id, customerId, name, categoryId, studio_mode, widthPx, heightPx, bleedPx, safeMarginPx,
        backgroundColor, backgroundImage, elementsJson, pages_json, version, is_booked, booked_at, booked_order_id,
        source_product_id, source_product_image, source_context_json,
        updated_at, created_at
      FROM ${TABLE}
      ${whereClause}
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    return {
      data: rows,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    };
  },

  deleteById: async (id, customerId) => {
    await ensureTableColumns();
    const [rows] = await db.execute(
      `SELECT is_booked FROM ${TABLE} WHERE id = ? AND customerId = ? LIMIT 1`,
      [id, customerId]
    );
    if (rows[0]?.is_booked) {
      return { affectedRows: 0, booked: true };
    }
    const [result] = await db.execute(
      `DELETE FROM ${TABLE} WHERE id = ? AND customerId = ?`,
      [id, customerId]
    );
    return result;
  },

  markBooked: async (id, customerId, orderId = null) => {
    await ensureTableColumns();
    const [result] = await db.execute(
      `UPDATE ${TABLE}
       SET is_booked = 1, booked_at = COALESCE(booked_at, NOW()), booked_order_id = COALESCE(booked_order_id, ?)
       WHERE id = ? AND customerId = ?`,
      [orderId, id, customerId]
    );
    return result;
  }
};

module.exports = designs;
