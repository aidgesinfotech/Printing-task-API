const db = require('../config/db');

function parseIntSafe(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function parseDecimalSafe(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

const Templates = {
  create: async (data) => {
    const sql = `
      INSERT INTO design_studio_templates
        (title, type, price, thumbnailUrl, data, categoryId, isFeatured, isActive, createdBy)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      String(data.title || '').trim(),
      (data.type || 'FREE') === 'PAID' ? 'PAID' : 'FREE',
      parseDecimalSafe(data.price),
      data.thumbnailUrl !== undefined && data.thumbnailUrl !== null && String(data.thumbnailUrl).trim() ? String(data.thumbnailUrl).trim() : null,
      String(data.data || ''),
      data.categoryId !== undefined ? parseIntSafe(data.categoryId) : null,
      data.isFeatured ? 1 : 0,
      data.isActive === undefined ? 1 : (data.isActive ? 1 : 0),
      data.createdBy !== undefined ? parseIntSafe(data.createdBy) : null
    ];

    const [result] = await db.execute(sql, params);
    return { insertId: result.insertId };
  },

  updateById: async (id, patch) => {
    const updates = [];
    const params = [];

    if (patch.title !== undefined) {
      updates.push('title = ?');
      params.push(String(patch.title || '').trim());
    }

    if (patch.type !== undefined) {
      updates.push('type = ?');
      params.push(patch.type === 'PAID' ? 'PAID' : 'FREE');
    }

    if (patch.price !== undefined) {
      updates.push('price = ?');
      params.push(parseDecimalSafe(patch.price));
    }

    if (patch.thumbnailUrl !== undefined) {
      updates.push('thumbnailUrl = ?');
      params.push(patch.thumbnailUrl === null ? null : String(patch.thumbnailUrl || '').trim());
    }

    if (patch.data !== undefined) {
      updates.push('data = ?');
      params.push(String(patch.data || ''));
    }

    if (patch.categoryId !== undefined) {
      updates.push('categoryId = ?');
      params.push(patch.categoryId === null ? null : parseIntSafe(patch.categoryId));
    }

    if (patch.isFeatured !== undefined) {
      updates.push('isFeatured = ?');
      params.push(patch.isFeatured ? 1 : 0);
    }

    if (patch.isActive !== undefined) {
      updates.push('isActive = ?');
      params.push(patch.isActive ? 1 : 0);
    }

    if (updates.length === 0) {
      return { affectedRows: 0 };
    }

    params.push(id);
    const [result] = await db.execute(
      `UPDATE design_studio_templates SET ${updates.join(', ')} WHERE id = ?`,
      params
    );

    return result;
  },

  deleteById: async (id) => {
    const [result] = await db.execute('DELETE FROM design_studio_templates WHERE id = ?', [id]);
    return result;
  },

  getById: async (id) => {
    const [rows] = await db.execute('SELECT * FROM design_studio_templates WHERE id = ?', [id]);
    return rows[0] || null;
  },

  listAdmin: async (query) => {
    const page = Math.max(1, parseIntSafe(query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseIntSafe(query.limit) || 10));
    const offset = (page - 1) * limit;

    const search = (query.search || '').trim();
    const type = query.type === 'PAID' ? 'PAID' : (query.type === 'FREE' ? 'FREE' : null);
    const categoryId = query.categoryId !== undefined ? parseIntSafe(query.categoryId) : null;
    const isFeatured = query.isFeatured !== undefined && query.isFeatured !== '' ? (parseIntSafe(query.isFeatured) ? 1 : 0) : null;
    const isActive = query.isActive !== undefined && query.isActive !== '' ? (parseIntSafe(query.isActive) ? 1 : 0) : null;

    let where = ' WHERE 1=1';
    const params = [];

    if (search) {
      where += ' AND title LIKE ?';
      params.push(`%${search}%`);
    }
    if (type) {
      where += ' AND type = ?';
      params.push(type);
    }
    if (categoryId) {
      where += ' AND categoryId = ?';
      params.push(categoryId);
    }
    if (isFeatured !== null) {
      where += ' AND isFeatured = ?';
      params.push(isFeatured);
    }
    if (isActive !== null) {
      where += ' AND isActive = ?';
      params.push(isActive);
    }

    const [rows] = await db.execute(
      `SELECT * FROM design_studio_templates ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [countRows] = await db.execute(
      `SELECT COUNT(*) as total FROM design_studio_templates ${where}`,
      params
    );

    const total = countRows[0]?.total || 0;

    return {
      data: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  },

  listPublic: async (query) => {
    const page = Math.max(1, parseIntSafe(query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseIntSafe(query.limit) || 12));
    const offset = (page - 1) * limit;

    const search = (query.search || '').trim();
    const type = query.type === 'PAID' ? 'PAID' : (query.type === 'FREE' ? 'FREE' : null);
    const categoryId = query.categoryId !== undefined ? parseIntSafe(query.categoryId) : null;
    const featuredOnly = query.featured === '1' || query.featured === 1 || query.featured === true || query.featured === 'true';

    let where = ' WHERE isActive = 1';
    const params = [];

    if (search) {
      where += ' AND title LIKE ?';
      params.push(`%${search}%`);
    }
    if (type) {
      where += ' AND type = ?';
      params.push(type);
    }
    if (categoryId) {
      where += ' AND categoryId = ?';
      params.push(categoryId);
    }
    if (featuredOnly) {
      where += ' AND isFeatured = 1';
    }

    const [rows] = await db.execute(
      `SELECT id, title, type, price, thumbnailUrl, categoryId, isFeatured, created_at, data
       FROM design_studio_templates
       ${where}
       ORDER BY isFeatured DESC, created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [countRows] = await db.execute(
      `SELECT COUNT(*) as total FROM design_studio_templates ${where}`,
      params
    );

    const total = countRows[0]?.total || 0;

    return {
      data: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }
};

module.exports = Templates;
