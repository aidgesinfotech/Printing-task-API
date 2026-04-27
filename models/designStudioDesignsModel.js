const db = require('../config/db');

const TABLE = 'design_studio_designs';

function safeJsonStringify(value) {
  try {
    return JSON.stringify(value ?? null);
  } catch {
    return JSON.stringify(null);
  }
}

const designs = {
  create: async (payload) => {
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
      version = 1
    } = payload;

    const elementsJson = safeJsonStringify(elements);
    const pagesJson = pages ? safeJsonStringify(pages) : null;

    const sql = `INSERT INTO ${TABLE}
      (customerId, name, categoryId, widthPx, heightPx, bleedPx, safeMarginPx, backgroundColor, backgroundImage, elementsJson, pages_json, version, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`;

    const params = [
      customerId,
      name,
      categoryId ?? null,
      widthPx,
      heightPx,
      bleedPx,
      safeMarginPx,
      backgroundColor,
      backgroundImage,
      elementsJson,
      pagesJson,
      version
    ];

    const [result] = await db.execute(sql, params);
    return result;
  },

  updateById: async (id, customerId, payload) => {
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
      version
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
    const [rows] = await db.execute(
      `SELECT * FROM ${TABLE} WHERE id = ? AND customerId = ? LIMIT 1`,
      [id, customerId]
    );
    return rows?.[0] ?? null;
  },

  listByCustomer: async (customerId, options = {}) => {
    const { page = 1, limit = 20, search, categoryId } = options;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE customerId = ?';
    const params = [customerId];

    if (categoryId) {
      whereClause += ' AND categoryId = ?';
      params.push(categoryId);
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
      `SELECT id, customerId, name, categoryId, widthPx, heightPx, bleedPx, safeMarginPx,
        backgroundColor, backgroundImage, version, updated_at, created_at
      FROM ${TABLE}
      ${whereClause}
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?`,
      [...params, limit, offset]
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
    const [result] = await db.execute(
      `DELETE FROM ${TABLE} WHERE id = ? AND customerId = ?`,
      [id, customerId]
    );
    return result;
  }
};

module.exports = designs;
